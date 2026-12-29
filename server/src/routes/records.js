const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../integration/auth.adapter');
const { writeRateLimiter } = require('../middleware/rateLimiters');
const { AppError } = require('../utils/errors');
const {
  listRecords,
  exportRecordsCsv,
  createRecord,
  getRecordById,
  replaceRecord,
  patchRecord,
  updateRecordStatus,
  deleteRecord,
  restoreRecord,
  permanentDeleteRecord,
  bulkRecordsAction,
  listRecordActivities,
  uploadAttachment,
  downloadAttachment,
  deleteAttachment,
} = require('../controllers/recordsController');
const {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
} = require('../controllers/tasksController');
const {
  listComments,
  createComment,
  updateComment,
  deleteComment,
} = require('../controllers/commentsController');

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/csv',
  'text/plain',
]);

const attachmentStorage = multer.diskStorage({
  destination(req, _file, cb) {
    const dir = path.resolve(
      __dirname,
      '../../uploads/attachments',
      String(req.user.tenantId),
      String(req.params.id)
    );
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    const ext = path.extname(file.originalname || '').slice(0, 12) || '';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const attachmentUpload = multer({
  storage: attachmentStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_ATTACHMENT_MIMES.has(file.mimetype)) {
      return cb(new AppError(400, 'Allowed formats: PNG, JPEG, WEBP, PDF, CSV, TXT', 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

const router = express.Router();

router.use(requireAuth());

router.get('/', listRecords);
router.get('/export', exportRecordsCsv);
router.post('/bulk', writeRateLimiter, bulkRecordsAction);
router.post('/', writeRateLimiter, createRecord);

router.get('/:id', getRecordById);
router.put('/:id', writeRateLimiter, replaceRecord);
router.patch('/:id', writeRateLimiter, patchRecord);
router.patch('/:id/status', writeRateLimiter, updateRecordStatus);
router.delete('/:id', writeRateLimiter, deleteRecord);
router.post('/:id/restore', writeRateLimiter, restoreRecord);
router.delete('/:id/permanent', writeRateLimiter, permanentDeleteRecord);

router.get('/:id/activities', listRecordActivities);

router.get('/:id/tasks', listTasks);
router.post('/:id/tasks', writeRateLimiter, createTask);
router.patch('/:id/tasks/:taskId', writeRateLimiter, updateTask);
router.delete('/:id/tasks/:taskId', writeRateLimiter, deleteTask);

router.get('/:id/comments', listComments);
router.post('/:id/comments', writeRateLimiter, createComment);
router.patch('/:id/comments/:commentId', writeRateLimiter, updateComment);
router.delete('/:id/comments/:commentId', writeRateLimiter, deleteComment);

router.post('/:id/attachments', writeRateLimiter, attachmentUpload.single('file'), uploadAttachment);
router.get('/:id/attachments/:attachmentId', downloadAttachment);
router.delete('/:id/attachments/:attachmentId', writeRateLimiter, deleteAttachment);

module.exports = router;
