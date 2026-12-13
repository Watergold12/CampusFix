const jwt = require('jsonwebtoken');
const request = require('supertest');
const User = require('../src/models/User');
const authorize = require('../src/middleware/authorize');
const createApp = require('../src/app');

jest.mock('../src/models/User', () => {
  const MockUser = jest.fn();
  MockUser.findById = jest.fn();
  MockUser.findOne = jest.fn();
  return MockUser;
});

const config = {
  nodeEnv: 'test',
  clientOrigin: 'http://localhost:5173',
  jwtSecret: 'a-test-secret-that-is-long-enough-to-satisfy-the-32-character-minimum',
  jwtExpiresIn: '1h',
};

const app = createApp(config);

describe('authentication API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('registers a student, ignoring a requested administrator role', async () => {
    const savedUser = {
      id: 'user-123',
      name: 'Student One',
      email: 'student@example.edu',
      role: 'student',
      save: jest.fn().mockResolvedValue(undefined),
    };
    User.mockImplementation(function MockUser(input) {
      Object.assign(this, savedUser, { passwordHash: input.passwordHash, role: input.role });
      this.save = savedUser.save;
    });

    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({
        name: 'Student One',
        email: 'student@example.edu',
        password: 'a-long-test-password',
        role: 'administrator',
      });

    expect(response.status).toBe(201);
    expect(response.body.data.user).toEqual({
      id: 'user-123',
      name: 'Student One',
      email: 'student@example.edu',
      role: 'student',
    });
    expect(response.body.data.token).toBeTruthy();
    expect(savedUser.save).toHaveBeenCalled();
    expect(response.text).not.toContain('passwordHash');
  });

  test('rejects invalid registration input with field details', async () => {
    const response = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'S', email: 'bad-email', password: 'short' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'name' }),
      expect.objectContaining({ field: 'email' }),
      expect.objectContaining({ field: 'password' }),
    ]));
  });

  test('login selects the hash and issues a token only for a valid password', async () => {
    const user = {
      id: 'user-123',
      name: 'Student One',
      email: 'student@example.edu',
      role: 'student',
      verifyPassword: jest.fn().mockResolvedValue(true),
    };
    const select = jest.fn().mockResolvedValue(user);
    User.findOne.mockReturnValue({ select });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'student@example.edu', password: 'a-long-test-password' });

    expect(response.status).toBe(200);
    expect(select).toHaveBeenCalledWith('+passwordHash');
    expect(user.verifyPassword).toHaveBeenCalledWith('a-long-test-password');
    expect(jwt.verify(response.body.data.token, config.jwtSecret).sub).toBe('user-123');
    expect(response.text).not.toContain('passwordHash');
  });

  test('rejects incorrect credentials with a generic response', async () => {
    const user = {
      verifyPassword: jest.fn().mockResolvedValue(false),
    };
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'student@example.edu', password: 'a-long-test-password' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  test('requires a valid bearer token and loads the current user for /me', async () => {
    const token = jwt.sign({ sub: 'user-123' }, config.jwtSecret);
    const select = jest.fn().mockResolvedValue({
      id: 'user-123',
      name: 'Student One',
      email: 'student@example.edu',
      role: 'student',
    });
    User.findById.mockReturnValue({ select });

    const response = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.user).toEqual({
      id: 'user-123',
      name: 'Student One',
      email: 'student@example.edu',
      role: 'student',
    });
    expect(select).toHaveBeenCalledWith('name email role');

    const missing = await request(app).get('/api/v1/auth/me');
    expect(missing.status).toBe(401);
    expect(missing.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  test('rejects expired or invalid tokens and missing database users', async () => {
    const invalid = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid');
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe('INVALID_TOKEN');

    const expiredToken = jwt.sign({ sub: 'user-123' }, config.jwtSecret, { expiresIn: -1 });
    const expired = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);

    User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    const revoked = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${jwt.sign({ sub: 'deleted' }, config.jwtSecret)}`);
    expect(revoked.status).toBe(401);
  });

  test('denies non-administrators in the role guard', () => {
    const next = jest.fn();
    const middleware = authorize('administrator');

    middleware({ user: { role: 'student' } }, {}, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      status: 403,
      code: 'FORBIDDEN',
    }));
  });

  test('limits repeated registration and login attempts per client IP', async () => {
    const limitedApp = createApp(config);
    let response;
    for (let attempt = 0; attempt < 11; attempt += 1) {
      response = await request(limitedApp)
        .post('/api/v1/auth/login')
        .send({ email: 'invalid', password: 'x' });
    }

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('TOO_MANY_AUTH_ATTEMPTS');
  });

  test('persists passwords as bcrypt hashes and does not serialize the hash', async () => {
    const SchemaUser = jest.requireActual('../src/models/User');
    const user = new SchemaUser({
      name: 'Student One',
      email: 'student@example.edu',
      passwordHash: 'a-long-test-password',
    });
    const saveHook = SchemaUser.schema.s.hooks._pres.get('save')
      .find(({ fn }) => fn.name === 'hashPassword').fn;
    await saveHook.call(user);

    expect(user.passwordHash).not.toBe('a-long-test-password');
    expect(await user.verifyPassword('a-long-test-password')).toBe(true);
    expect(user.toJSON()).not.toHaveProperty('passwordHash');
    expect(user.role).toBe('student');
  });
});
