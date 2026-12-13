import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import axios from 'axios'
import api, {
  clearToken,
  getApiError,
  getToken,
  saveToken,
  TOKEN_KEY,
} from '../api/client.js'
import { getCurrentUser, login, register } from '../api/auth.js'
import { homeForRole, errorMessage } from '../auth/authUtils.js'
import {
  createRequest,
  getAdminRequest,
  getAdminStats,
  getAttachment,
  getStudentRequest,
  listAdminRequests,
  listStudentRequests,
  updateAdminRequest,
  updateStudentRequest,
  uploadAttachments,
} from '../api/requests.js'
import { filterStudentRequests, summarizeStudentRequests } from '../pages/requestFilters.js'
import { maxImageFiles, maxImageSize, validateImageSelection } from '../components/attachmentValidation.js'

const originalAdapter = api.defaults.adapter
const originalWindow = globalThis.window

afterEach(() => {
  api.defaults.adapter = originalAdapter
  if (originalWindow === undefined) {
    delete globalThis.window
  } else {
    globalThis.window = originalWindow
  }
})

function installBrowserStorage() {
  const values = new Map()
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  }
}

test('auth wrappers use the established endpoints, payloads, and response contract', async () => {
  installBrowserStorage()
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const data = config.url.endsWith('/register')
      ? { data: { user: { id: 's1', role: 'student' }, token: 'registered-token' } }
      : config.url.endsWith('/login')
        ? { data: { user: { id: 's1', role: 'student' }, token: 'login-token' } }
        : { data: { user: { id: 's1', role: 'student' } } }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }

  assert.deepEqual(await register({ name: 'Student', email: 's@campus.edu', password: 'long-password' }), {
    user: { id: 's1', role: 'student' },
    token: 'registered-token',
  })
  const loginResult = await login({ email: 's@campus.edu', password: 'long-password' })
  assert.deepEqual(loginResult, {
    user: { id: 's1', role: 'student' },
    token: 'login-token',
  })
  saveToken(loginResult.token)
  assert.deepEqual(await getCurrentUser(), { id: 's1', role: 'student' })

  assert.deepEqual(calls.map(({ method, url }) => [method, url]), [
    ['post', '/auth/register'],
    ['post', '/auth/login'],
    ['get', '/auth/me'],
  ])
  assert.deepEqual(JSON.parse(calls[0].data), {
    name: 'Student',
    email: 's@campus.edu',
    password: 'long-password',
  })
  assert.deepEqual(JSON.parse(calls[1].data), {
    email: 's@campus.edu',
    password: 'long-password',
  })
  assert.equal(calls[2].headers.Authorization, 'Bearer login-token')
  assert.equal(getToken(), 'login-token')
})

test('token storage is safe when no browser exists and clears tokens on 401', async () => {
  delete globalThis.window
  assert.equal(getToken(), null)
  saveToken('ignored-outside-browser')
  clearToken()

  installBrowserStorage()
  saveToken('expired')
  api.defaults.adapter = async (config) => {
    const response = { status: 401, data: { error: { message: 'Expired token' } }, headers: {}, config }
    throw new axios.AxiosError('Request failed', axios.AxiosError.ERR_BAD_REQUEST, config, null, response)
  }

  await assert.rejects(api.get('/auth/me'))
  assert.equal(getToken(), null)
})

test('role homes and backend error messages remain explicit', () => {
  assert.equal(homeForRole('administrator'), '/admin')
  assert.equal(homeForRole('student'), '/student')
  assert.equal(errorMessage({ response: { data: { error: { message: 'Invalid credentials' } } } }), 'Invalid credentials')
  assert.equal(getApiError({ response: { data: { error: { message: 'Invalid input' } } } }), 'Invalid input')
  assert.equal(getApiError(new Error('Network unavailable')), 'Network unavailable')
  assert.equal(TOKEN_KEY, 'campusfix.token')
})

test('dashboard API helpers use only supported routes, query keys, and response shapes', async () => {
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const data = config.url === '/admin/dashboard/stats'
      ? { data: { total: 4, byStatus: { submitted: 2 }, byPriority: { high: 1 } } }
      : { data: { requests: [{ _id: 'r1' }] }, pagination: { page: 1, pages: 1, total: 1 } }
    return { data, status: 200, statusText: 'OK', headers: {}, config }
  }

  const student = await listStudentRequests({ page: 2, pageSize: 50 })
  const admin = await listAdminRequests({
    page: 3,
    pageSize: 10,
    status: 'submitted',
    priority: 'high',
    search: '  broken sink  ',
  })
  const stats = await getAdminStats()

  assert.equal(student.data.requests[0]._id, 'r1')
  assert.equal(admin.pagination.total, 1)
  assert.deepEqual(calls[0].params, { page: 2, pageSize: 50 })
  assert.deepEqual(calls[1].params, {
    page: 3,
    pageSize: 10,
    status: 'submitted',
    priority: 'high',
    search: 'broken sink',
  })
  assert.deepEqual(stats, { total: 4, byStatus: { submitted: 2 }, byPriority: { high: 1 } })
  assert.deepEqual(calls.map(({ url }) => url), [
    '/requests',
    '/admin/requests',
    '/admin/dashboard/stats',
  ])
})

test('student search and status filters work across loaded pages and summaries', () => {
  const requests = [
    { title: 'Broken sink', description: 'Leak by the stairs', location: 'North Hall', category: 'Plumbing', status: 'submitted' },
    { title: 'Broken light', description: 'Lamp is out', location: 'South Hall', category: 'Electrical', status: 'in_progress' },
    { title: 'Desk repair', description: 'Loose leg', location: 'Library', category: 'Furniture', status: 'resolved' },
  ]

  assert.deepEqual(
    filterStudentRequests(requests, { search: '  NORTH ', status: 'submitted' }),
    [requests[0]],
  )
  assert.deepEqual(filterStudentRequests(requests, { search: 'broken', status: 'all' }), requests.slice(0, 2))
  assert.deepEqual(summarizeStudentRequests(requests), { total: 3, active: 2, resolved: 1 })
})

test('request helpers match the backend payloads, detail lookup, updates, and protected image contracts', async () => {
  const calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    if (config.url === '/admin/requests') {
      const page = config.params.page
      return {
        data: {
          data: { requests: page === 1 ? [] : [{ _id: 'request-9', status: 'submitted' }] },
          pagination: { page, pages: 2, total: 1 },
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }
    if (config.responseType === 'blob') {
      return { data: new Blob(['image']), status: 200, statusText: 'OK', headers: {}, config }
    }
    return {
      data: { data: { request: { _id: 'request-9', title: 'Broken light' }, attachments: [{ id: 'image-1' }] } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }

  assert.equal((await createRequest({
    title: 'Broken light',
    description: 'The hallway light is out.',
    location: 'North Hall',
    category: 'Electrical',
  }))._id, 'request-9')
  assert.equal((await getStudentRequest('request-9')).title, 'Broken light')
  assert.equal((await updateStudentRequest('request-9', { title: 'Updated light' }))._id, 'request-9')
  assert.equal((await updateAdminRequest('request-9', { status: 'in_progress' }))._id, 'request-9')
  assert.deepEqual(await uploadAttachments('request-9', [new Blob(['fake-image'])]), [{ id: 'image-1' }])
  assert.equal((await getAttachment('request-9', 'image-1')).size, 5)
  assert.equal((await getAttachment('request-9', 'image-1', true)).size, 5)
  assert.equal((await getAdminRequest('request-9'))._id, 'request-9')

  assert.deepEqual(calls.slice(0, 4).map(({ method, url }) => [method, url]), [
    ['post', '/requests'],
    ['get', '/requests/request-9'],
    ['patch', '/requests/request-9'],
    ['patch', '/admin/requests/request-9'],
  ])
  assert.deepEqual(JSON.parse(calls[0].data), {
    title: 'Broken light',
    description: 'The hallway light is out.',
    location: 'North Hall',
    category: 'Electrical',
  })
  assert.equal(calls[4].url, '/requests/request-9/attachments')
  assert.equal(calls[4].data.getAll('images').length, 1)
  assert.equal(calls[5].url, '/requests/request-9/attachments/image-1')
  assert.equal(calls[5].responseType, 'blob')
  assert.equal(calls[6].url, '/admin/requests/request-9/attachments/image-1')
  assert.equal(calls[7].url, '/admin/requests')
  assert.deepEqual(calls[7].params, { page: 1, pageSize: 100 })
  assert.equal(calls[8].params.page, 2)
})

test('image preview selection accepts supported images and reports type, size, and count errors', () => {
  const image = { name: 'repair.png', type: 'image/png', size: 1024 }
  assert.deepEqual(validateImageSelection([image]), { files: [image] })
  assert.match(validateImageSelection([{ name: 'notes.txt', type: 'text/plain', size: 10 }]).error, /supported image/)
  assert.match(validateImageSelection([{ name: 'large.jpg', type: 'image/jpeg', size: maxImageSize + 1 }]).error, /larger than 5 MB/)
  assert.match(validateImageSelection(Array(maxImageFiles + 1).fill(image)).error, /up to 5 images/)
  assert.match(validateImageSelection([image], maxImageFiles).error, /up to 5 images/)
})
