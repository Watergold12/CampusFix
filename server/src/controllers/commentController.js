const Comment = require('../models/Comment');
const MaintenanceRequest = require('../models/MaintenanceRequest');
const notificationService = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const { pageOptions } = require('./requestController');

async function findAccessibleRequest(req) {
  const filter = { _id: req.params.id };
  if (req.user.role === 'student') {
    filter.requester = req.user.id;
  }

  const maintenanceRequest = req.user.role === 'student'
    ? await MaintenanceRequest.findOne(filter)
    : await MaintenanceRequest.findById(req.params.id);
  if (!maintenanceRequest) {
    throw new ApiError(404, 'REQUEST_NOT_FOUND', 'Maintenance request not found');
  }
  return maintenanceRequest;
}

const commentController = {
  list: async (req, res) => {
    await findAccessibleRequest(req);
    const { page, pageSize, skip } = pageOptions(req.query);
    const filter = { request: req.params.id };
    const [comments, total] = await Promise.all([
      Comment.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate('author', 'name'),
      Comment.countDocuments(filter),
    ]);

    return res.status(200).json({
      data: { comments },
      pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
    });
  },

  create: async (req, res) => {
    const maintenanceRequest = await findAccessibleRequest(req);
    const previousAuthorIds = await Comment.distinct('author', { request: req.params.id });
    const comment = await Comment.create({
      request: req.params.id,
      author: req.user.id,
      authorRole: req.user.role,
      content: req.body.content,
    });
    await notificationService.commentCreated(comment, maintenanceRequest, previousAuthorIds);
    await comment.populate('author', 'name');

    return res.status(201).json({ data: { comment } });
  },
};

module.exports = commentController;
