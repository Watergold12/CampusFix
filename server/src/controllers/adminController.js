const MaintenanceRequest = require('../models/MaintenanceRequest');
const notificationService = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const { pageOptions } = require('./requestController');

const allowedTransitions = {
  submitted: ['in_progress', 'rejected'],
  in_progress: ['resolved', 'rejected'],
  resolved: [],
  rejected: [],
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const adminController = {
  listRequests: async (req, res) => {
    const { page, pageSize, skip } = pageOptions(req.query);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.search) {
      const search = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [
        { title: search },
        { description: search },
        { location: search },
      ];
    }

    const [requests, total] = await Promise.all([
      MaintenanceRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
      MaintenanceRequest.countDocuments(filter),
    ]);

    return res.status(200).json({
      data: { requests },
      pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
    });
  },

  updateRequest: async (req, res, next) => {
    const maintenanceRequest = await MaintenanceRequest.findById(req.params.id);
    if (!maintenanceRequest) {
      return next(new ApiError(404, 'REQUEST_NOT_FOUND', 'Maintenance request not found'));
    }

    let statusEvent;
    let priorityEvent;
    if (req.body.status && req.body.status !== maintenanceRequest.status) {
      const allowed = allowedTransitions[maintenanceRequest.status] || [];
      if (!allowed.includes(req.body.status)) {
        return next(new ApiError(409, 'INVALID_STATUS_TRANSITION', 'This status transition is not allowed'));
      }
      statusEvent = {
        actor: req.user.id,
        from: maintenanceRequest.status,
        to: req.body.status,
        note: req.body.note,
      };
      maintenanceRequest.statusHistory.push(statusEvent);
      maintenanceRequest.status = req.body.status;
    }
    if (req.body.priority && req.body.priority !== maintenanceRequest.priority) {
      priorityEvent = {
        actor: req.user.id,
        from: maintenanceRequest.priority,
        to: req.body.priority,
      };
      maintenanceRequest.priorityHistory.push(priorityEvent);
      maintenanceRequest.priority = req.body.priority;
    }

    await maintenanceRequest.save();
    if (statusEvent) {
      const savedEvent = maintenanceRequest.statusHistory[maintenanceRequest.statusHistory.length - 1];
      await notificationService.statusChanged(maintenanceRequest, req.user.id, savedEvent || statusEvent);
    }
    if (priorityEvent) {
      const savedEvent = maintenanceRequest.priorityHistory[maintenanceRequest.priorityHistory.length - 1];
      await notificationService.priorityChanged(maintenanceRequest, req.user.id, savedEvent || priorityEvent);
    }
    return res.status(200).json({ data: { request: maintenanceRequest } });
  },

  dashboardStats: async (req, res) => {
    const [total, byStatus, byPriority] = await Promise.all([
      MaintenanceRequest.countDocuments(),
      MaintenanceRequest.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      MaintenanceRequest.aggregate([
        { $group: { _id: '$priority', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
    ]);

    return res.status(200).json({
      data: {
        total,
        byStatus: Object.fromEntries(byStatus.map(({ _id, count }) => [_id, count])),
        byPriority: Object.fromEntries(byPriority.map(({ _id, count }) => [_id, count])),
      },
    });
  },
};

module.exports = adminController;
