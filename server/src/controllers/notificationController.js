const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const { pageOptions } = require('./requestController');

const notificationController = {
  list: async (req, res) => {
    const { page, pageSize, skip } = pageOptions(req.query);
    const filter = { recipient: req.user.id };
    if (req.query.unreadOnly === 'true') filter.readAt = null;
    const [notifications, total] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate('request', 'title status priority'),
      Notification.countDocuments(filter),
    ]);

    return res.status(200).json({
      data: { notifications },
      pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
    });
  },

  unreadCount: async (req, res) => {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user.id,
      readAt: null,
    });
    return res.status(200).json({ data: { unreadCount } });
  },

  markRead: async (req, res, next) => {
    let notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user.id, readAt: null },
      { $set: { readAt: new Date() } },
      { new: true },
    );
    if (!notification) {
      notification = await Notification.findOne({
        _id: req.params.id,
        recipient: req.user.id,
      });
    }
    if (!notification) {
      return next(new ApiError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found'));
    }
    return res.status(200).json({ data: { notification } });
  },

  markAllRead: async (req, res) => {
    const result = await Notification.updateMany(
      { recipient: req.user.id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    return res.status(200).json({ data: { updatedCount: result.modifiedCount } });
  },
};

module.exports = notificationController;
