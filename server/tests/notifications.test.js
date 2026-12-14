const jwt = require('jsonwebtoken');
const request = require('supertest');
const Notification = require('../src/models/Notification');
const User = require('../src/models/User');
const createApp = require('../src/app');

jest.mock('../src/models/Notification', () => ({
  countDocuments: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateMany: jest.fn(),
}));

jest.mock('../src/models/User', () => ({
  findById: jest.fn(),
}));

const config = {
  nodeEnv: 'test',
  clientOrigin: 'http://localhost:5173',
  jwtSecret: 'a-test-secret-that-is-long-enough-to-satisfy-the-32-character-minimum',
};
const app = createApp(config);
const recipientId = '507f1f77bcf86cd799439011';
const otherUserId = '507f1f77bcf86cd799439012';
const notificationId = '507f1f77bcf86cd799439033';

function tokenFor(id) {
  return jwt.sign({ sub: id }, config.jwtSecret);
}

function authenticateAs(id) {
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue({
      id,
      name: 'User',
      email: 'user@example.edu',
      role: 'student',
    }),
  });
}

function mockFindPage(records = []) {
  const query = {
    sort: jest.fn(() => query),
    skip: jest.fn(() => query),
    limit: jest.fn(() => query),
    populate: jest.fn().mockResolvedValue(records),
  };
  Notification.find.mockReturnValue(query);
  return query;
}

describe('notification API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('lists only the authenticated recipient’s notifications with unread filtering', async () => {
    authenticateAs(recipientId);
    const query = mockFindPage([{ id: notificationId }]);
    Notification.countDocuments.mockResolvedValue(1);

    const response = await request(app)
      .get('/api/v1/notifications?unreadOnly=true&page=2&pageSize=10')
      .set('Authorization', `Bearer ${tokenFor(recipientId)}`);

    expect(response.status).toBe(200);
    expect(Notification.find).toHaveBeenCalledWith({ recipient: recipientId, readAt: null });
    expect(query.skip).toHaveBeenCalledWith(10);
    expect(query.limit).toHaveBeenCalledWith(10);
    expect(query.populate).toHaveBeenCalledWith('request', 'title status priority');
    expect(response.body.pagination).toEqual({ page: 2, pageSize: 10, total: 1, pages: 1 });
  });

  test('returns an unread count scoped to the authenticated recipient', async () => {
    authenticateAs(recipientId);
    Notification.countDocuments.mockResolvedValue(3);

    const response = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${tokenFor(recipientId)}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ unreadCount: 3 });
    expect(Notification.countDocuments).toHaveBeenCalledWith({
      recipient: recipientId,
      readAt: null,
    });
  });

  test('marks only the recipient’s notification as read and conceals other users’ records', async () => {
    authenticateAs(recipientId);
    const readNotification = { id: notificationId, recipient: recipientId, readAt: new Date() };
    Notification.findOneAndUpdate.mockResolvedValue(readNotification);

    const response = await request(app)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${tokenFor(recipientId)}`);
    expect(response.status).toBe(200);
    expect(Notification.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: notificationId, recipient: recipientId, readAt: null },
      { $set: { readAt: expect.any(Date) } },
      { new: true },
    );

    Notification.findOneAndUpdate.mockResolvedValue(null);
    Notification.findOne.mockResolvedValue(null);
    const hidden = await request(app)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${tokenFor(recipientId)}`);
    expect(hidden.status).toBe(404);
    expect(Notification.findOne).toHaveBeenCalledWith({
      _id: notificationId,
      recipient: recipientId,
    });
  });

  test('marks all and only the authenticated recipient’s unread notifications as read', async () => {
    authenticateAs(recipientId);
    Notification.updateMany.mockResolvedValue({ modifiedCount: 2 });

    const response = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${tokenFor(recipientId)}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ updatedCount: 2 });
    expect(Notification.updateMany).toHaveBeenCalledWith(
      { recipient: recipientId, readAt: null },
      { $set: { readAt: expect.any(Date) } },
    );
  });

  test('requires authentication and validates list filters and identifiers', async () => {
    const unauthenticated = await request(app).get('/api/v1/notifications');
    expect(unauthenticated.status).toBe(401);

    authenticateAs(otherUserId);
    const invalidFilter = await request(app)
      .get('/api/v1/notifications?unreadOnly=yes')
      .set('Authorization', `Bearer ${tokenFor(otherUserId)}`);
    expect(invalidFilter.status).toBe(400);

    const invalidId = await request(app)
      .patch('/api/v1/notifications/not-an-id/read')
      .set('Authorization', `Bearer ${tokenFor(otherUserId)}`);
    expect(invalidId.status).toBe(400);
  });
});
