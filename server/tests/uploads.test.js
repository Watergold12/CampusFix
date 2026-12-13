const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const MaintenanceRequest = require('../src/models/MaintenanceRequest');
const User = require('../src/models/User');
const createApp = require('../src/app');

jest.mock('../src/models/MaintenanceRequest', () => ({
  findOne: jest.fn(),
}));

jest.mock('../src/models/User', () => ({
  findById: jest.fn(),
}));

const studentId = '507f1f77bcf86cd799439011';
const otherStudentId = '507f1f77bcf86cd799439022';
const adminId = '507f1f77bcf86cd799439033';
const requestId = '507f1f77bcf86cd799439044';
const attachmentId = '507f1f77bcf86cd799439055';
const config = {
  nodeEnv: 'test',
  clientOrigin: 'http://localhost:5173',
  jwtSecret: 'a-test-secret-that-is-long-enough-to-satisfy-the-32-character-minimum',
  uploadDir: path.join(os.tmpdir(), `campusfix-test-uploads-${process.pid}`),
  maxUploadBytes: 1024,
  maxFilesPerRequest: 2,
};
const app = createApp(config);

function tokenFor(id) {
  return jwt.sign({ sub: id }, config.jwtSecret);
}

function authenticateAs(user) {
  User.findById.mockReturnValue({
    select: jest.fn().mockResolvedValue(user),
  });
}

function requestWithAttachments(overrides = {}) {
  const savedAttachments = [];
  const maintenanceRequest = {
    id: requestId,
    requester: studentId,
    status: 'submitted',
    attachments: {
      length: 0,
      push(...attachments) {
        savedAttachments.push(...attachments.map((attachment) => ({
          ...attachment,
          id: attachmentId,
        })));
        this.length = savedAttachments.length;
      },
      slice(start) {
        return savedAttachments.slice(start);
      },
      id(id) {
        return savedAttachments.find((attachment) => attachment.id === id);
      },
    },
    save: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  MaintenanceRequest.findOne.mockResolvedValue(maintenanceRequest);
  return maintenanceRequest;
}

describe('private image attachments', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await fs.rm(config.uploadDir, { recursive: true, force: true });
    authenticateAs({ id: studentId, name: 'Student', email: 's@example.edu', role: 'student' });
  });

  afterAll(async () => {
    await fs.rm(config.uploadDir, { recursive: true, force: true });
  });

  test('stores only recognized image bytes and returns metadata without paths', async () => {
    const maintenanceRequest = requestWithAttachments();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);

    const response = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .attach('images', png, { filename: '../../private.png', contentType: 'image/png' });

    expect(response.status).toBe(201);
    expect(response.body.data.attachments).toEqual([
      expect.objectContaining({ originalName: 'private.png', mimeType: 'image/png', size: png.length }),
    ]);
    expect(response.text).not.toContain(config.uploadDir);
    expect(maintenanceRequest.save).toHaveBeenCalled();

    const attachment = maintenanceRequest.attachments.id(attachmentId);
    const filePath = path.join(config.uploadDir, attachment.storageKey);
    expect(await fs.readFile(filePath)).toEqual(png);
  });

  test('rejects MIME-spoofed, unsupported, oversized, and missing files', async () => {
    requestWithAttachments();
    const spoofed = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .attach('images', Buffer.from('not an image'), { filename: 'fake.png', contentType: 'image/png' });
    expect(spoofed.status).toBe(400);
    expect(spoofed.body.error.code).toBe('INVALID_IMAGE');

    const unsupported = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .attach('images', Buffer.from('text'), { filename: 'text.txt', contentType: 'text/plain' });
    expect(unsupported.status).toBe(400);

    const oversized = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .attach(
        'images',
        Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(1100)]),
        { filename: 'large.png', contentType: 'image/png' },
      );
    expect(oversized.status).toBe(413);

    const missing = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('IMAGE_REQUIRED');
  });

  test('scopes student attachment upload and retrieval to owned requests', async () => {
    authenticateAs({ id: otherStudentId, name: 'Other Student', email: 'o@example.edu', role: 'student' });
    MaintenanceRequest.findOne.mockResolvedValue(null);
    const notOwnerUpload = await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${tokenFor(otherStudentId)}`)
      .attach('images', Buffer.from([0xff, 0xd8, 0xff]), { filename: 'x.jpg', contentType: 'image/jpeg' });
    expect(notOwnerUpload.status).toBe(404);
    expect(MaintenanceRequest.findOne).toHaveBeenCalledWith({
      _id: requestId,
      requester: otherStudentId,
      status: 'submitted',
    });

    const notOwnerDownload = await request(app)
      .get(`/api/v1/requests/${requestId}/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${tokenFor(otherStudentId)}`);
    expect(notOwnerDownload.status).toBe(404);
    expect(MaintenanceRequest.findOne).toHaveBeenLastCalledWith({
      _id: requestId,
      'attachments._id': attachmentId,
      requester: otherStudentId,
    });
  });

  test('serves stored files only through authenticated owner or admin endpoints', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);
    const maintenanceRequest = requestWithAttachments();
    await request(app)
      .post(`/api/v1/requests/${requestId}/attachments`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`)
      .attach('images', png, { filename: 'image.png', contentType: 'image/png' });
    const attachment = maintenanceRequest.attachments.id(attachmentId);

    const owner = await request(app)
      .get(`/api/v1/requests/${requestId}/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${tokenFor(studentId)}`);
    expect(owner.status).toBe(200);
    expect(owner.headers['content-type']).toContain('image/png');
    expect(Buffer.from(owner.body)).toEqual(png);

    authenticateAs({ id: adminId, name: 'Admin', email: 'a@example.edu', role: 'administrator' });
    MaintenanceRequest.findOne.mockResolvedValue({
      attachments: { id: () => attachment },
    });
    const admin = await request(app)
      .get(`/api/v1/admin/requests/${requestId}/attachments/${attachmentId}`)
      .set('Authorization', `Bearer ${tokenFor(adminId)}`);
    expect(admin.status).toBe(200);
    expect(MaintenanceRequest.findOne).toHaveBeenLastCalledWith({
      _id: requestId,
      'attachments._id': attachmentId,
    });

    const unauthenticated = await request(app)
      .get(`/api/v1/requests/${requestId}/attachments/${attachmentId}`);
    expect(unauthenticated.status).toBe(401);
  });
});
