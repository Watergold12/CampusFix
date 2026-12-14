const MaintenanceRequest = require('../models/MaintenanceRequest');
const notificationService = require('../services/notificationService');
const ApiError = require('../utils/ApiError');

function pageOptions(query) {
  const page = Number.parseInt(query.page || '1', 10);
  const pageSize = Number.parseInt(query.pageSize || '20', 10);
  return { page, pageSize, skip: (page - 1) * pageSize };
}

const requestController = {
  create: async (req, res) => {
    const maintenanceRequest = await MaintenanceRequest.create({
      requester: req.user.id,
      title: req.body.title,
      description: req.body.description,
      location: req.body.location,
      category: req.body.category,
    });
    await notificationService.requestCreated(maintenanceRequest, req.user.id);

    return res.status(201).json({ data: { request: maintenanceRequest } });
  },

  listMine: async (req, res) => {
    const { page, pageSize, skip } = pageOptions(req.query);
    const filter = { requester: req.user.id };
    const [requests, total] = await Promise.all([
      MaintenanceRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(pageSize),
      MaintenanceRequest.countDocuments(filter),
    ]);

    return res.status(200).json({
      data: { requests },
      pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) },
    });
  },

  getMine: async (req, res, next) => {
    const maintenanceRequest = await MaintenanceRequest.findOne({
      _id: req.params.id,
      requester: req.user.id,
    });
    if (!maintenanceRequest) {
      return next(new ApiError(404, 'REQUEST_NOT_FOUND', 'Maintenance request not found'));
    }

    return res.status(200).json({ data: { request: maintenanceRequest } });
  },

  updateMine: async (req, res, next) => {
    const updates = {};
    for (const field of ['title', 'description', 'location', 'category']) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const maintenanceRequest = await MaintenanceRequest.findOneAndUpdate(
      { _id: req.params.id, requester: req.user.id, status: 'submitted' },
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!maintenanceRequest) {
      return next(new ApiError(404, 'REQUEST_NOT_FOUND', 'Maintenance request not found'));
    }

    return res.status(200).json({ data: { request: maintenanceRequest } });
  },
};

module.exports = { ...requestController, pageOptions };
