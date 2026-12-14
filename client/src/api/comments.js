import api from './client.js'

const requestBase = (requestId, admin) => (
  `${admin ? '/admin/requests' : '/requests'}/${encodeURIComponent(requestId)}/comments`
)

export async function listComments(requestId, { page = 1, pageSize = 20, admin = false } = {}) {
  const { data } = await api.get(requestBase(requestId, admin), {
    params: { page, pageSize },
  })
  return data
}

export async function createComment(requestId, content, { admin = false } = {}) {
  const { data } = await api.post(requestBase(requestId, admin), { content })
  return data.data.comment
}
