const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MaintenanceRequest',
      required: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    authorRole: {
      type: String,
      enum: ['student', 'administrator'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 2000,
      validate: {
        validator: (content) => content.trim().length > 0,
        message: 'Comment content cannot be empty',
      },
    },
  },
  { timestamps: true },
);

commentSchema.index({ request: 1, createdAt: -1 });
commentSchema.index({ request: 1, author: 1 });

module.exports = mongoose.models.Comment || mongoose.model('Comment', commentSchema);
