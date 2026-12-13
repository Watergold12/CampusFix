const request = require('supertest');
const createApp = require('../src/app');

const app = createApp({
  nodeEnv: 'test',
  clientOrigin: 'http://localhost:5173',
});

describe('backend foundation', () => {
  test('serves the versioned health endpoint', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ok' } });
  });

  test('returns a consistent error response for unknown routes', async () => {
    const response = await request(app).get('/api/v1/missing');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found: GET /api/v1/missing',
      },
    });
  });

  test('rejects malformed JSON with a safe client error', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });
});
