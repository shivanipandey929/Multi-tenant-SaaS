const mongoose = require('mongoose');
const { tenantIsolationPlugin } = require('../plugins/tenantIsolation');

const ACTIVITY_ACTIONS = Object.freeze([
  'created',
  'updated',
  'status_changed',
  'archived',
  'restored',
  'deleted',
  'permanently_deleted',
  'task_added',
  'task_updated',
  'task_deleted',
  'comment_added',
]);

const activitySchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: ACTIVITY_ACTIONS,
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      default: null,
    },
    projectTitle: {
      type: String,
      required: true,
      trim: true,
    },
    details: {
      type: String,
      trim: true,
      default: '',
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    versionKey: false,
  }
);

activitySchema.index({ tenantId: 1, timestamp: -1 });
activitySchema.index({ tenantId: 1, projectId: 1, timestamp: -1 });
activitySchema.plugin(tenantIsolationPlugin);

module.exports = mongoose.model('Activity', activitySchema);
module.exports.ACTIVITY_ACTIONS = ACTIVITY_ACTIONS;
