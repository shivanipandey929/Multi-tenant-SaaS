const mongoose = require('mongoose');
const { PROJECT_STATUSES, PROJECT_PRIORITIES } = require('../constants/project');
const { tenantIsolationPlugin } = require('../plugins/tenantIsolation');

const projectSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: 'Planned',
      required: true,
    },
    priority: {
      type: String,
      enum: PROJECT_PRIORITIES,
      default: 'Medium',
      required: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    startDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    estimatedHours: {
      type: Number,
      min: 0,
      max: 10000,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
      default: null,
    },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ tenantId: 1, status: 1 });
projectSchema.index({ tenantId: 1, dueDate: 1 });
projectSchema.index({ tenantId: 1, assignedTo: 1 });
projectSchema.index({ tenantId: 1, isArchived: 1, createdAt: -1 });
projectSchema.index({ tenantId: 1, updatedAt: -1 });
projectSchema.index({ title: 'text', description: 'text' });
projectSchema.plugin(tenantIsolationPlugin);

module.exports = mongoose.model('Project', projectSchema);
