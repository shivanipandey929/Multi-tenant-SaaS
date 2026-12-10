const express = require('express');
const { requireAuth } = require('../integration/auth.adapter');
const { writeRateLimiter } = require('../middleware/rateLimiters');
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

module.exports = router;
