const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const User = require('../models/User');

function createNotificationService(models = { Comment, Notification, User }) {
  async function notifyRecipients({
    recipientIds,
    request,
    actorId,
    type,
    message,
    eventKey,
  }) {
    const recipients = [...new Set(recipientIds.map((id) => id.toString()))]
      .filter((id) => id !== actorId.toString());

    await Promise.all(recipients.map((recipient) => models.Notification.updateOne(
      { recipient, eventKey },
      {
        $setOnInsert: {
          recipient,
          request: request._id,
          actor: actorId,
          type,
          message,
          eventKey,
          readAt: null,
        },
      },
      { upsert: true },
    )));
  }

  async function administratorIds() {
    const administrators = await models.User.find({ role: 'administrator' }).select('_id');
    return administrators.map((admin) => admin._id);
  }

  return {
    async requestCreated(request, actorId) {
      const recipients = await administratorIds();
      await notifyRecipients({
        recipientIds: recipients,
        request,
        actorId,
        type: 'request_created',
        message: `New maintenance request: ${request.title}`,
        eventKey: `request-created:${request._id}`,
      });
    },

    async statusChanged(request, actorId, event) {
      await notifyRecipients({
        recipientIds: [request.requester],
        request,
        actorId,
        type: 'status_changed',
        message: `Request status changed to ${event.to.replace('_', ' ')}: ${request.title}`,
        eventKey: `status-changed:${event.eventId}`,
      });
    },

    async priorityChanged(request, actorId, event) {
      await notifyRecipients({
        recipientIds: [request.requester],
        request,
        actorId,
        type: 'priority_changed',
        message: `Request priority changed to ${event.to}: ${request.title}`,
        eventKey: `priority-changed:${event.eventId}`,
      });
    },

    async commentCreated(comment, request, previousAuthorIds) {
      const recipients = [request.requester, ...previousAuthorIds];
      if (comment.authorRole === 'student') {
        recipients.push(...await administratorIds());
      }

      await notifyRecipients({
        recipientIds: recipients,
        request,
        actorId: comment.author,
        type: 'new_comment',
        message: `New comment on: ${request.title}`,
        eventKey: `comment-created:${comment._id}`,
      });
    },
  };
}

module.exports = createNotificationService();
module.exports.createNotificationService = createNotificationService;
