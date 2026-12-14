const jwt = require('jsonwebtoken');
const request = require('supertest');
const Comment = require('../src/models/Comment');
const MaintenanceRequest = require('../src/models/MaintenanceRequest');
const User = require('../src/models/User');
const createApp = require('../src/app');

jest.mock('../src/models/Comment', () => ({
  countDocuments: jest.fn(),
  create: jest.fn(),
  distinct: jest.fn(),
  find: jest.fn(),
}));

jest.mock('../src/models/MaintenanceRequest', () => ({
  findById: jest.fn(),
  findOne: jest.fn(),
}));

jest.mock('../src/models/User', () => ({
  findById: jest.fn(),
}));

jest.mock('../src/services/notificationService', () => ({
  commentCreated: jest.fn(),
}));

const config = {
  nodeEnv: 'test',
  clientOrigin: 'http://localhost:5173',
  jwtSecret: 'a-test-secret-that-is-long-enough-to-satisfy-the-32-character-minimum',
};
const app = createApp(config);
const studentId = '507f1f77bcf86cd799439011';
const otherStudentId = '507f1f77bcf86cd799439012';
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
    limit: jest.fn(() => query),
    populate: jest.fn().mockResolvedValue(records),
  };
  Comment.find.mockReturnValue(query);
  return query;
}

describe('request comment API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('allows students to list comments only for their own requests', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    const query = mockFindPage([{ content: 'Please take a look.' }]);
    MaintenanceRequest.findOne.mockResolvedValue({ id: requestId });
    Comment.countDocuments.mockResolvedValue(1);

    const response = await request(app)
      .get(`/api/v1/requests/${requestId}/comments?page=2&pageSize=10`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);

    expect(response.status).toBe(200);
    expect(MaintenanceRequest.findOne).toHaveBeenCalledWith({ _id: requestId, requester: studentId });
    expect(Comment.find).toHaveBeenCalledWith({ request: requestId });
    expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
    expect(query.skip).toHaveBeenCalledWith(10);
    expect(query.limit).toHaveBeenCalledWith(10);
    expect(query.populate).toHaveBeenCalledWith('author', 'name');
    expect(response.body.pagination).toEqual({ page: 2, pageSize: 10, total: 1, pages: 1 });
  });

  test('hides another student’s request and does not query its comments', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    MaintenanceRequest.findOne.mockResolvedValue(null);

    const response = await request(app)
      .get(`/api/v1/requests/${requestId}/comments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('REQUEST_NOT_FOUND');
    expect(Comment.find).not.toHaveBeenCalled();
  });

  test('allows administrators to read comments on any existing request', async () => {
    authenticateAs({ id: adminId, name: 'Admin', email: 'a@example.edu', role: 'administrator' });
    MaintenanceRequest.findById.mockResolvedValue({ id: requestId });
    mockFindPage([]);
    Comment.countDocuments.mockResolvedValue(0);

    const response = await request(app)
      .get(`/api/v1/admin/requests/${requestId}/comments`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`);

    expect(response.status).toBe(200);
    expect(MaintenanceRequest.findById).toHaveBeenCalledWith(requestId);
  });

  test('allows administrators to comment on any existing request with their role recorded', async () => {
    authenticateAs({ id: adminId, name: 'Admin', email: 'a@example.edu', role: 'administrator' });
    MaintenanceRequest.findById.mockResolvedValue({ id: requestId });
    const savedComment = {
      id: '507f1f77bcf86cd799439044',
      request: requestId,
      author: adminId,
      authorRole: 'administrator',
      content: 'Work has been scheduled.',
      populate: jest.fn().mockResolvedValue(undefined),
    };
    Comment.create.mockResolvedValue(savedComment);

    const response = await request(app)
      .post(`/api/v1/admin/requests/${requestId}/comments`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`)
      .send({ content: 'Work has been scheduled.' });

    expect(response.status).toBe(201);
    expect(MaintenanceRequest.findById).toHaveBeenCalledWith(requestId);
    expect(Comment.create).toHaveBeenCalledWith({
      request: requestId,
      author: adminId,
      authorRole: 'administrator',
      content: 'Work has been scheduled.',
    });
    expect(savedComment.populate).toHaveBeenCalledWith('author', 'name');
  });

  test('creates comments using the authenticated author and rejects invalid or forged fields', async () => {
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    MaintenanceRequest.findOne.mockResolvedValue({ id: requestId });
    const savedComment = {
      id: '507f1f77bcf86cd799439044',
      request: requestId,
      author: studentId,
      authorRole: 'student',
      content: 'Please take a look.',
      populate: jest.fn().mockResolvedValue(undefined),
    };
    Comment.create.mockResolvedValue(savedComment);

    const forged = await request(app)
      .post(`/api/v1/requests/${requestId}/comments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .send({ content: 'Hello', author: adminId });
    expect(forged.status).toBe(400);
    expect(Comment.create).not.toHaveBeenCalled();

    const invalid = await request(app)
      .post(`/api/v1/requests/${requestId}/comments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .send({ content: '   ' });
    expect(invalid.status).toBe(400);

    const response = await request(app)
      .post(`/api/v1/requests/${requestId}/comments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .send({ content: '  Please take a look.  ' });

    expect(response.status).toBe(201);
    expect(Comment.create).toHaveBeenCalledWith({
      request: requestId,
      author: studentId,
      authorRole: 'student',
      content: 'Please take a look.',
    });
    expect(response.body.data.comment.authorRole).toBe('student');
  });

  test('requires authentication, enforces administrator routes, and validates pagination', async () => {
    const unauthenticated = await request(app)
      .get(`/api/v1/requests/${requestId}/comments`);
    expect(unauthenticated.status).toBe(401);

    authenticateAs({ id: otherStudentId, name: 'Student', email: 's2@example.edu', role: 'student' });
    const forbidden = await request(app)
      .post(`/api/v1/admin/requests/${requestId}/comments`)
      .set('Authorization', `Bearer ${tokenFor(otherStudentId)}`)
      .send({ content: 'Hello' });
    expect(forbidden.status).toBe(403);

    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
    const invalidPage = await request(app)
      .get(`/api/v1/requests/${requestId}/comments?pageSize=101`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);
    expect(invalidPage.status).toBe(400);
  });
});
