const mongoose = require('mongoose');

const priorityHistorySchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId(),
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    from: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      required: true,
    },
    to: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const statusHistorySchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId(),
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    from: {
      type: String,
      enum: ['submitted', 'in_progress', 'resolved', 'rejected'],
    },
    to: {
      type: String,
      enum: ['submitted', 'in_progress', 'resolved', 'rejected'],
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const attachmentSchema = new mongoose.Schema(
  {
    storageKey: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 1 },
  },
  { _id: true },
);

const maintenanceRequestSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 5000,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    status: {
      type: String,
      enum: ['submitted', 'in_progress', 'resolved', 'rejected'],
      default: 'submitted',
      required: true,
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      required: true,
      index: true,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    priorityHistory: {
      type: [priorityHistorySchema],
      default: [],
    },
  },
  { timestamps: true },
);

maintenanceRequestSchema.index({ requester: 1, createdAt: -1 });
maintenanceRequestSchema.index({ status: 1, priority: 1, createdAt: -1 });

module.exports = mongoose.models.MaintenanceRequest
  || mongoose.model('MaintenanceRequest', maintenanceRequestSchema);
