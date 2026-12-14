import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import api from '../api/client.js'
import { createComment, listComments } from '../api/comments.js'
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications.js'

const originalAdapter = api.defaults.adapter

afterEach(() => {
  api.defaults.adapter = originalAdapter
})

test('comment wrappers use the role-specific routes and paginated response contract', async () => {
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const data = config.method === 'post'
      ? { data: { comment: { id: 'comment-1' } } }
      : { data: { comments: [{ id: 'comment-1' }] }, pagination: { page: 2, pages: 2 } }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }

  const student = await listComments('request/1', { page: 2, pageSize: 5 })
  const admin = await createComment('request-2', 'Technician assigned.', { admin: true })

  assert.equal(student.pagination.page, 2)
  assert.deepEqual(admin, { id: 'comment-1' })
  assert.equal(calls[0].url, '/requests/request%2F1/comments')
  assert.deepEqual(calls[0].params, { page: 2, pageSize: 5 })
  assert.equal(calls[1].url, '/admin/requests/request-2/comments')
  assert.deepEqual(JSON.parse(calls[1].data), { content: 'Technician assigned.' })
})

test('notification wrappers match the list, count, and recipient read endpoints', async () => {
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const data = config.url.endsWith('/unread-count')
      ? { data: { unreadCount: 4 } }
      : config.url.endsWith('/read-all')
        ? { data: { updatedCount: 4 } }
        : config.method === 'patch'
          ? { data: { notification: { id: 'notification-1', readAt: '2026-12-01' } } }
          : { data: { notifications: [{ id: 'notification-1' }] }, pagination: { page: 1 } }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }

  const list = await listNotifications({ page: 1, pageSize: 10, unreadOnly: true })
  const count = await getUnreadNotificationCount()
  const marked = await markNotificationRead('notification/1')
  const updatedCount = await markAllNotificationsRead()

  assert.equal(list.data.notifications[0].id, 'notification-1')
  assert.equal(count, 4)
  assert.equal(marked.readAt, '2026-12-01')
  assert.equal(updatedCount, 4)
  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
    ['get', '/notifications'],
    ['get', '/notifications/unread-count'],
    ['patch', '/notifications/notification%2F1/read'],
    ['patch', '/notifications/read-all'],
  ])
  assert.deepEqual(calls[0].params, { page: 1, pageSize: 10, unreadOnly: true })
})
