const Notification = require('../models/Notification');
const { isValidObjectId } = require('../validation/recordSchemas');
const { syncDeadlineNotificationsForUser } = require('../utils/notificationHelper');
const { AppError } = require('../utils/errors');

async function listNotifications(req, res, next) {
  try {
    const tenantId = req.user.tenantId;
    const userId = req.user.userId;

    await syncDeadlineNotificationsForUser({ tenantId, userId });

    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ tenantId, userId })
        .sort({ createdAt: -1 })
        .limit(30)
        .populate('actorId', 'name')
        .lean(),
      Notification.countDocuments({ tenantId, userId, read: false }),
    ]);

    return res.json({
      data: notifications,
      unreadCount,
    });
  } catch (err) {
    return next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      throw new AppError(400, 'Invalid notification ID');
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, tenantId: req.user.tenantId, userId: req.user.userId },
      { $set: { read: true } },
      { new: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'Notification not found');
    }

    return res.json({ data: updated });
  } catch (err) {
    return next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { tenantId: req.user.tenantId, userId: req.user.userId, read: false },
      { $set: { read: true } }
    );

    return res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
