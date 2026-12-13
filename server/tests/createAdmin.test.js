const {
  createAdmin,
  readAdminCredentials,
  run,
} = require('../scripts/createAdmin');

const credentials = {
  mongoUri: 'mongodb://localhost/campusfix-test',
  email: 'admin@example.edu',
  password: 'a-secure-test-password',
};

function createUserModel({ existing = null } = {}) {
  const savedUsers = [];
  const query = { select: jest.fn().mockResolvedValue(existing) };
  const UserModel = jest.fn(function MockUser(input) {
    Object.assign(this, input);
    this.save = jest.fn(async () => savedUsers.push(this));
  });
  UserModel.findOne = jest.fn().mockReturnValue(query);
  return { UserModel, query, savedUsers };
}

describe('administrator provisioning utility', () => {
  afterEach(() => {
    process.exitCode = 0;
  });

  test('requires a valid Mongo URI, administrator email, and bounded password', () => {
    expect(() => readAdminCredentials({})).toThrow('MONGODB_URI must be set');
    expect(() => readAdminCredentials({
      MONGODB_URI: 'mongodb://localhost/test',
      ADMIN_EMAIL: 'not-an-email',
      ADMIN_PASSWORD: 'a-secure-test-password',
    })).toThrow('ADMIN_EMAIL must be a valid email address');
    expect(() => readAdminCredentials({
      MONGODB_URI: 'mongodb://localhost/test',
      ADMIN_EMAIL: 'admin@example.edu',
      ADMIN_PASSWORD: 'short',
    })).toThrow('ADMIN_PASSWORD must be between 10 and 128 characters');

    expect(readAdminCredentials({
      MONGODB_URI: 'mongodb://localhost/test',
      ADMIN_EMAIL: ' Admin@Example.EDU ',
      ADMIN_PASSWORD: 'a-secure-test-password',
    })).toEqual({
      mongoUri: 'mongodb://localhost/test',
      email: 'admin@example.edu',
      password: 'a-secure-test-password',
    });
  });

  test('creates an administrator with the exact role and existing model password field', async () => {
    const { UserModel, query, savedUsers } = createUserModel();

    const output = await createAdmin({ credentials, UserModel });

    expect(output).toBe('Administrator account created.');
    expect(UserModel.findOne).toHaveBeenCalledWith({ email: credentials.email });
    expect(query.select).toHaveBeenCalledWith('role');
    expect(savedUsers).toHaveLength(1);
    expect(savedUsers[0]).toMatchObject({
      name: 'Campus Administrator',
      email: credentials.email,
      passwordHash: credentials.password,
      role: 'administrator',
    });
    expect(savedUsers[0].save).toHaveBeenCalled();
  });

  test('does not duplicate or overwrite an existing administrator', async () => {
    const existing = { role: 'administrator' };
    const { UserModel, savedUsers } = createUserModel({ existing });

    const output = await createAdmin({
      credentials: { ...credentials, password: 'a-different-password' },
      UserModel,
    });

    expect(output).toBe('Administrator already exists; no changes made.');
    expect(savedUsers).toHaveLength(0);
    expect(UserModel).not.toHaveBeenCalled();
  });

  test('refuses to promote an existing non-administrator account', async () => {
    const { UserModel, savedUsers } = createUserModel({ existing: { role: 'student' } });

    await expect(createAdmin({ credentials, UserModel })).rejects.toMatchObject({
      code: 'ADMIN_EMAIL_NON_ADMIN',
    });
    expect(savedUsers).toHaveLength(0);
    expect(UserModel).not.toHaveBeenCalled();
  });

  test('uses environment credentials, disconnects, and never logs passwords or database errors', async () => {
    const { UserModel } = createUserModel();
    const logger = { log: jest.fn(), error: jest.fn() };
    const connect = jest.fn().mockResolvedValue(undefined);
    const disconnect = jest.fn().mockResolvedValue(undefined);

    await run({
      env: {
        MONGODB_URI: credentials.mongoUri,
        ADMIN_EMAIL: credentials.email,
        ADMIN_PASSWORD: credentials.password,
      },
      UserModel,
      connect,
      disconnect,
      logger,
    });

    expect(connect).toHaveBeenCalledWith(credentials.mongoUri);
    expect(disconnect).toHaveBeenCalled();
    expect(logger.log).toHaveBeenCalledWith('Administrator account created.');
    expect(JSON.stringify(logger)).not.toContain(credentials.password);

    logger.log.mockClear();
    logger.error.mockClear();
    connect.mockRejectedValueOnce(new Error(`Connection failed for ${credentials.mongoUri}?password=${credentials.password}`));
    await run({
      env: {
        MONGODB_URI: credentials.mongoUri,
        ADMIN_EMAIL: credentials.email,
        ADMIN_PASSWORD: credentials.password,
      },
      UserModel,
      connect,
      disconnect,
      logger,
    });

    expect(logger.error).toHaveBeenCalledWith(
      'Administrator provisioning failed. Check the required environment variables and database connection.',
    );
    expect(JSON.stringify(logger)).not.toContain(credentials.password);
    expect(disconnect).toHaveBeenCalledTimes(2);
    expect(process.exitCode).toBe(1);
  });
});
