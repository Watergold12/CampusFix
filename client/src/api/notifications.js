import api from './client.js'

export async function listNotifications({ page = 1, pageSize = 20, unreadOnly = false } = {}) {
  const { data } = await api.get('/notifications', {
    params: { page, pageSize, unreadOnly },
  })
  return data
}

export async function getUnreadNotificationCount() {
  const { data } = await api.get('/notifications/unread-count')
  return data.data.unreadCount
}

export async function markNotificationRead(id) {
  const { data } = await api.patch(`/notifications/${encodeURIComponent(id)}/read`)
  return data.data.notification
}

export async function markAllNotificationsRead() {
  const { data } = await api.patch('/notifications/read-all')
  return data.data.updatedCount
}
