import api from './client.js'

export async function listStudentRequests({ page = 1, pageSize = 100 } = {}) {
  const { data } = await api.get('/requests', { params: { page, pageSize } })
  return data
}

export async function listAdminRequests({ page = 1, pageSize = 20, status, priority, search } = {}) {
  const params = { page, pageSize }
  if (status) params.status = status
  if (priority) params.priority = priority
  if (search?.trim()) params.search = search.trim()
  const { data } = await api.get('/admin/requests', { params })
  return data
}

export async function getAdminStats() {
  const { data } = await api.get('/admin/dashboard/stats')
  return data.data
}

export async function createRequest(payload) {
  const { data } = await api.post('/requests', payload)
  return data.data.request
}

export async function getStudentRequest(id) {
  const { data } = await api.get(`/requests/${encodeURIComponent(id)}`)
  return data.data.request
}

export async function getAdminRequest(id) {
  let page = 1
  let pages = 1
  while (page <= pages) {
    const result = await listAdminRequests({ page, pageSize: 100 })
    const match = result.data.requests.find((item) => (item._id || item.id) === id)
    if (match) return match
    pages = result.pagination.pages
    page += 1
  }
  throw new Error('Maintenance request not found')
}

export async function updateStudentRequest(id, payload) {
  const { data } = await api.patch(`/requests/${encodeURIComponent(id)}`, payload)
  return data.data.request
}

export async function updateAdminRequest(id, payload) {
  const { data } = await api.patch(`/admin/requests/${encodeURIComponent(id)}`, payload)
  return data.data.request
}

export async function uploadAttachments(id, files) {
  const formData = new FormData()
  files.forEach((file) => formData.append('images', file))
  const { data } = await api.post(`/requests/${encodeURIComponent(id)}/attachments`, formData)
  return data.data.attachments
}

export async function getAttachment(id, attachmentId, admin = false) {
  const base = admin ? '/admin/requests' : '/requests'
  const { data } = await api.get(
    `${base}/${encodeURIComponent(id)}/attachments/${encodeURIComponent(attachmentId)}`,
    { responseType: 'blob' },
  )
  return data
}
