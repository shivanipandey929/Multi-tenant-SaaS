const mongoose = require('mongoose');
const { tenantIsolationPlugin } = require('../plugins/tenantIsolation');

const commentSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
    },
    editedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

commentSchema.index({ tenantId: 1, projectId: 1, createdAt: 1 });
commentSchema.plugin(tenantIsolationPlugin);

module.exports = mongoose.model('Comment', commentSchema);
