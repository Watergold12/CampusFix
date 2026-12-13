import api from './client.js'

export async function register({ name, email, password }) {
  const { data } = await api.post('/auth/register', { name, email, password })
  return data.data
}

export async function login({ email, password }) {
  const { data } = await api.post('/auth/login', { email, password })
  return data.data
}

export async function getCurrentUser() {
  const { data } = await api.get('/auth/me')
  return data.data.user
}
