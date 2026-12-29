const mongoose = require('mongoose');
const { PROJECT_STATUSES, PROJECT_PRIORITIES, CAMPAIGN_CHANNELS } = require('../constants/project');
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
    clientName: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    channel: {
      type: String,
      enum: CAMPAIGN_CHANNELS,
      default: 'Instagram',
      required: true,
    },
    budget: {
      type: Number,
      min: 0,
      max: 100000000,
      default: 0,
    },
    spent: {
      type: Number,
      min: 0,
      max: 100000000,
      default: 0,
    },
    goal: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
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
    attachments: [
      {
        originalName: { type: String, required: true, trim: true, maxlength: 200 },
        filename: { type: String, required: true },
        mimeType: { type: String, required: true },
        size: { type: Number, required: true, min: 1 },
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

projectSchema.index({ tenantId: 1, status: 1 });
projectSchema.index({ tenantId: 1, channel: 1 });
projectSchema.index({ tenantId: 1, dueDate: 1 });
projectSchema.index({ tenantId: 1, assignedTo: 1 });
projectSchema.index({ tenantId: 1, isArchived: 1, createdAt: -1 });
projectSchema.index({ tenantId: 1, updatedAt: -1 });
projectSchema.index({ title: 'text', description: 'text' });
projectSchema.plugin(tenantIsolationPlugin);

module.exports = mongoose.model('Project', projectSchema);
