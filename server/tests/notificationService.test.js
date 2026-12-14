const { createNotificationService } = require('../src/services/notificationService');

const requestId = '507f1f77bcf86cd799439033';
const requesterId = '507f1f77bcf86cd799439011';
const studentAuthorId = '507f1f77bcf86cd799439012';
const adminAuthorId = '507f1f77bcf86cd799439013';
const adminOneId = '507f1f77bcf86cd799439021';
const adminTwoId = '507f1f77bcf86cd799439022';

function makeService(admins = []) {
  const Notification = { updateOne: jest.fn().mockResolvedValue({ upsertedCount: 1 }) };
  const User = {
    find: jest.fn().mockReturnValue({
      select: jest.fn().mockResolvedValue(admins.map((_id) => ({ _id }))),
    }),
  };
  return {
    service: createNotificationService({ Notification, User }),
    Notification,
    User,
  };
}

function recipientIds(Notification) {
  return Notification.updateOne.mock.calls.map(([filter]) => filter.recipient).sort();
}

describe('notification event generation', () => {
  test('notifies all admins, owner, and previous authors for student comments once, excluding commenter', async () => {
    const { service, Notification, User } = makeService([adminOneId, adminTwoId]);
    const comment = { _id: 'comment-event-1', author: studentAuthorId, authorRole: 'student' };
    const maintenanceRequest = { _id: requestId, requester: requesterId, title: 'Broken sink' };

    await service.commentCreated(
      comment,
      maintenanceRequest,
      [studentAuthorId, requesterId, adminOneId, adminOneId],
    );

    expect(recipientIds(Notification)).toEqual([adminOneId, adminTwoId, requesterId].sort());
    expect(User.find).toHaveBeenCalledWith({ role: 'administrator' });
    expect(Notification.updateOne).toHaveBeenCalledWith(
      { recipient: requesterId, eventKey: 'comment-created:comment-event-1' },
      {
        $setOnInsert: expect.objectContaining({
          recipient: requesterId,
          request: requestId,
          actor: studentAuthorId,
          type: 'new_comment',
          readAt: null,
        }),
      },
      { upsert: true },
    );
  });

  test('notifies owner and previous authors for administrator comments, excluding commenter', async () => {
    const { service, Notification, User } = makeService();
    const comment = { _id: 'comment-event-2', author: adminAuthorId, authorRole: 'administrator' };
    const maintenanceRequest = { _id: requestId, requester: requesterId, title: 'Broken sink' };

    await service.commentCreated(
      comment,
      maintenanceRequest,
      [adminAuthorId, requesterId, studentAuthorId, studentAuthorId],
    );

    expect(recipientIds(Notification)).toEqual([requesterId, studentAuthorId].sort());
    expect(User.find).not.toHaveBeenCalled();
  });

  test('uses stable event keys for request creation, status changes, and priority changes', async () => {
    const { service, Notification } = makeService([adminOneId, adminTwoId]);
    const maintenanceRequest = {
      _id: requestId,
      requester: requesterId,
      title: 'Broken sink',
    };

    await service.requestCreated(maintenanceRequest, requesterId);
    await service.statusChanged(maintenanceRequest, adminAuthorId, {
      eventId: 'status-event-1',
      to: 'in_progress',
    });
    await service.priorityChanged(maintenanceRequest, adminAuthorId, {
      eventId: 'priority-event-1',
      to: 'urgent',
    });

    expect(Notification.updateOne.mock.calls.map(([filter]) => filter.eventKey)).toEqual([
      `request-created:${requestId}`,
      `request-created:${requestId}`,
      'status-changed:status-event-1',
      'priority-changed:priority-event-1',
    ]);
  });
});
