const jwt = require('jsonwebtoken');
const request = require('supertest');
const MaintenanceRequest = require('../src/models/MaintenanceRequest');
const User = require('../src/models/User');
const notificationService = require('../src/services/notificationService');
const createApp = require('../src/app');

jest.mock('../src/models/MaintenanceRequest', () => ({
  aggregate: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

jest.mock('../src/models/User', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
}));

jest.mock('../src/services/notificationService', () => ({
  requestCreated: jest.fn(),
  statusChanged: jest.fn(),
  priorityChanged: jest.fn(),
  commentCreated: jest.fn(),
}));

const config = {
  nodeEnv: 'test',
  clientOrigin: 'http://localhost:5173',
  jwtSecret: 'a-test-secret-that-is-long-enough-to-satisfy-the-32-character-minimum',
};
const app = createApp(config);
const studentId = '507f1f77bcf86cd799439011';
const adminId = '507f1f77bcf86cd799439022';
const requestId = '507f1f77bcf86cd799439033';

function tokenFor(id) {
  return jwt.sign({ sub: id }, config.jwtSecret);
}

function authenticateAs(user) {
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(user),
  });
}

function mockFindPage(records = []) {
  const query = {
    sort: jest.fn(() => query),
    skip: jest.fn(() => query),
    limit: jest.fn().mockResolvedValue(records),
  };
  MaintenanceRequest.find.mockReturnValue(query);
  return query;
}

describe('maintenance request API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('creates a submitted request for the authenticated student only', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    const saved = { id: requestId, status: 'submitted', priority: 'medium' };
    MaintenanceRequest.create.mockResolvedValue(saved);

    const response = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .send({
        title: 'Broken sink',
        description: 'The sink in the dormitory bathroom is leaking.',
        location: 'Dorm A, room 12',
        category: 'Plumbing',
        requester: adminId,
        status: 'resolved',
        priority: 'urgent',
      });

    expect(response.status).toBe(400);
    expect(MaintenanceRequest.create).not.toHaveBeenCalled();

    const validResponse = await request(app)
      .post('/api/v1/requests')
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .send({
        title: 'Broken sink',
        description: 'The sink in the dormitory bathroom is leaking.',
        location: 'Dorm A, room 12',
        category: 'Plumbing',
      });

    expect(validResponse.status).toBe(201);
    expect(MaintenanceRequest.create).toHaveBeenCalledWith({
      requester: studentId,
      title: 'Broken sink',
      description: 'The sink in the dormitory bathroom is leaking.',
      location: 'Dorm A, room 12',
      category: 'Plumbing',
    });
    expect(notificationService.requestCreated).toHaveBeenCalledWith(saved, studentId);
  });

  test('lists only the authenticated student’s requests with bounded pagination', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    const query = mockFindPage([{ _id: requestId }]);
    MaintenanceRequest.countDocuments.mockResolvedValue(21);

    const response = await request(app)
      .get('/api/v1/requests?page=2&pageSize=10')
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);

    expect(response.status).toBe(200);
    expect(MaintenanceRequest.find).toHaveBeenCalledWith({ requester: studentId });
    expect(query.skip).toHaveBeenCalledWith(10);
    expect(query.limit).toHaveBeenCalledWith(10);
    expect(response.body.pagination).toEqual({ page: 2, pageSize: 10, total: 21, pages: 3 });
  });

  test('hides another student’s request and scopes edits by owner and submitted status', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    MaintenanceRequest.findOne.mockResolvedValue(null);

    const hidden = await request(app)
      .get(`/api/v1/requests/${requestId}`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);
    expect(hidden.status).toBe(404);
    expect(MaintenanceRequest.findOne).toHaveBeenCalledWith({ _id: requestId, requester: studentId });

    const updated = { id: requestId, title: 'Updated title' };
    MaintenanceRequest.findOneAndUpdate.mockResolvedValue(updated);
    const response = await request(app)
      .patch(`/api/v1/requests/${requestId}`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .send({ title: 'Updated title' });

    expect(response.status).toBe(200);
    expect(MaintenanceRequest.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: requestId, requester: studentId, status: 'submitted' },
      { $set: { title: 'Updated title' } },
      { new: true, runValidators: true },
    );
  });

  test('rejects empty/invalid request updates and requires authentication', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    const empty = await request(app)
      .patch(`/api/v1/requests/${requestId}`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .send({});
    expect(empty.status).toBe(400);

    const badId = await request(app)
      .get('/api/v1/requests/not-an-id')
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);
    expect(badId.status).toBe(400);

    const unauthenticated = await request(app).get('/api/v1/requests');
    expect(unauthenticated.status).toBe(401);
  });
});

describe('administrator request workflows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('filters and paginates requests for administrators only', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    const denied = await request(app)
      .get('/api/v1/admin/requests')
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);
    expect(denied.status).toBe(403);

    authenticateAs({ id: adminId, name: 'Admin', email: 'a@example.edu', role: 'administrator' });
    const query = mockFindPage([]);
    MaintenanceRequest.countDocuments.mockResolvedValue(0);
    const response = await request(app)
      .get('/api/v1/admin/requests?status=submitted&priority=high&search=sink&page=1&pageSize=5')
      .set('Authorization', `Bearer ${tokenFor(adminId)}`);

    expect(response.status).toBe(200);
    expect(MaintenanceRequest.find).toHaveBeenCalledWith(expect.objectContaining({
      status: 'submitted',
      priority: 'high',
      $or: expect.arrayContaining([
        { title: expect.objectContaining({ source: 'sink', ignoreCase: true }) },
      ]),
    }));
    expect(query.limit).toHaveBeenCalledWith(5);
  });

  test('rejects unsupported filters, unsafe page sizes, and invalid admin update fields', async () => {
    authenticateAs({ id: adminId, name: 'Admin', email: 'a@example.edu', role: 'administrator' });

    const invalidFilter = await request(app)
      .get('/api/v1/admin/requests?status=unknown')
      .set('Authorization', `Bearer ${tokenFor(adminId)}`);
    expect(invalidFilter.status).toBe(400);

    const unsafePage = await request(app)
      .get('/api/v1/admin/requests?pageSize=1000')
      .set('Authorization', `Bearer ${tokenFor(adminId)}`);
    expect(unsafePage.status).toBe(400);

    const invalidUpdate = await request(app)
      .patch(`/api/v1/admin/requests/${requestId}`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`)
      .send({ requester: studentId, role: 'student' });
    expect(invalidUpdate.status).toBe(400);
    expect(MaintenanceRequest.findById).not.toHaveBeenCalled();
  });

  test('records an administrator status transition and priority update', async () => {
    authenticateAs({ id: adminId, name: 'Admin', email: 'a@example.edu', role: 'administrator' });
    const maintenanceRequest = {
      id: requestId,
      status: 'submitted',
      priority: 'medium',
      statusHistory: { push: jest.fn() },
      priorityHistory: { push: jest.fn() },
      save: jest.fn().mockResolvedValue(undefined),
    };
    MaintenanceRequest.findById.mockResolvedValue(maintenanceRequest);

    const response = await request(app)
      .patch(`/api/v1/admin/requests/${requestId}`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`)
      .send({ status: 'in_progress', priority: 'high', note: 'Work assigned' });

    expect(response.status).toBe(200);
    expect(maintenanceRequest.status).toBe('in_progress');
    expect(maintenanceRequest.priority).toBe('high');
    expect(maintenanceRequest.statusHistory.push).toHaveBeenCalledWith({
      actor: adminId,
      from: 'submitted',
      to: 'in_progress',
      note: 'Work assigned',
    });
    expect(notificationService.statusChanged).toHaveBeenCalledWith(
      maintenanceRequest,
      adminId,
      expect.objectContaining({ to: 'in_progress' }),
    );
    expect(notificationService.priorityChanged).toHaveBeenCalledWith(
      maintenanceRequest,
      adminId,
      expect.objectContaining({ to: 'high' }),
    );
    expect(maintenanceRequest.save).toHaveBeenCalled();
  });

  test('rejects invalid status transitions and provides aggregate dashboard stats', async () => {
    authenticateAs({ id: adminId, name: 'Admin', email: 'a@example.edu', role: 'administrator' });
    MaintenanceRequest.findById.mockResolvedValue({
      id: requestId,
      status: 'resolved',
      priority: 'medium',
      statusHistory: { push: jest.fn() },
      save: jest.fn(),
    });

    const transition = await request(app)
      .patch(`/api/v1/admin/requests/${requestId}`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`)
      .send({ status: 'in_progress' });
    expect(transition.status).toBe(409);
    expect(transition.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    MaintenanceRequest.countDocuments.mockResolvedValue(7);
    MaintenanceRequest.aggregate
      .mockResolvedValueOnce([{ _id: 'submitted', count: 4 }, { _id: 'resolved', count: 3 }])
      .mockResolvedValueOnce([{ _id: 'medium', count: 6 }, { _id: 'high', count: 1 }]);
    const stats = await request(app)
      .get('/api/v1/admin/dashboard/stats')
      .set('Authorization', `Bearer ${tokenFor(adminId)}`);
    expect(stats.status).toBe(200);
    expect(stats.body.data).toEqual({
      total: 7,
      byStatus: { submitted: 4, resolved: 3 },
      byPriority: { medium: 6, high: 1 },
    });
  });
});
