# CampusFix Architecture

## Overview

CampusFix is a campus maintenance management application with separate student and administrator experiences. The repository contains:

- a React 19 single-page application built with Vite 8 and Tailwind CSS 4;
- an Express 5 REST API using JavaScript and `/api/v1` routes;
- MongoDB persistence through Mongoose 9;
- JWT bearer authentication and bcrypt password hashing;
- private, local-disk image storage for request attachments.

The student and administrator APIs share one MongoDB-backed application but enforce separate route roles and request ownership rules.

```mermaid
flowchart LR
    Browser[React Browser App] -->|HTTPS / REST| API[Express API /api/v1]
    API --> Auth[JWT Authentication]
    Auth --> User[(User Collection)]
    API --> Requests[(MaintenanceRequest Collection)]
    API --> Comments[(Comment Collection)]
    API --> Notifications[(Notification Collection)]
    API --> Attachments[Private Upload Directory]
```

## Backend architecture

The server entry point is `server/src/server.js`. It loads validated environment configuration, connects Mongoose to MongoDB, creates the HTTP server, and handles shutdown for `SIGINT` and `SIGTERM`.

`server/src/app.js` creates the Express application and installs:

- Helmet;
- CORS restricted to `CLIENT_ORIGIN`;
- a 1 MB JSON request limit;
- Morgan logging outside test mode;
- versioned API routes;
- a shared 404 handler;
- a shared error handler.

Backend modules are organized into configuration, routes, controllers, models, middleware, validators, services, and utilities.

```mermaid
sequenceDiagram
    participant C as Client
    participant R as Route
    participant V as Validator
    participant A as Auth Middleware
    participant Ctrl as Controller
    participant DB as MongoDB

    C->>R: HTTP request + bearer token
    R->>A: Authenticate
    A->>DB: Load public user fields
    A-->>R: req.user
    R->>V: Validate fields/query/IDs
    V-->>Ctrl: Validated request
    Ctrl->>DB: Authorized query/update
    DB-->>Ctrl: Result
    Ctrl-->>C: { data, pagination? } or error
```

## Frontend architecture

The browser application is mounted by `client/src/main.jsx` and uses React Router 7 routes in `client/src/App.jsx`.

`AuthProvider` restores a session by calling `/auth/me` when a token exists in `localStorage` under `campusfix.token`. `ProtectedRoute` separates student and administrator route trees. Axios is centralized in `client/src/api/client.js`; the request interceptor adds the bearer token and the response interceptor clears it on HTTP 401.

The frontend default API origin is `http://localhost:5000/api/v1`; it can be replaced with `VITE_API_URL`.

Main areas are:

- login and student registration;
- protected student and administrator dashboards;
- student request creation;
- student and administrator request detail pages;
- private image preview/upload UI;
- role-aware comment sections;
- a shared-shell notification bell with unread polling.

## MongoDB models

### User

`server/src/models/User.js` stores:

- `name`: required, trimmed, 2–80 characters;
- `email`: required, trimmed, lowercased, unique, maximum 254 characters;
- `passwordHash`: required, hidden by default and excluded by `toJSON`;
- `role`: `student` or `administrator`;
- Mongoose timestamps.

The `pre('save')` hook bcrypt-hashes `passwordHash` exactly once when that field is modified. The hook uses cost 12. The model also provides `verifyPassword(password)`.

Public registration always creates `role: student`. Administrator accounts must be created by `server/scripts/createAdmin.js`.

### MaintenanceRequest

`server/src/models/MaintenanceRequest.js` stores:

- `requester`: required `User` ObjectId;
- `title`: required, trimmed, 3–120 characters;
- `description`: required, trimmed, 10–5000 characters;
- `location`: required, trimmed, maximum 200 characters;
- `category`: required, trimmed, maximum 80 characters;
- `status`: `submitted`, `in_progress`, `resolved`, or `rejected`;
- `priority`: `low`, `medium`, `high`, or `urgent`;
- `attachments`: private image metadata;
- `statusHistory`: actor, previous and next status, optional note, event ID and timestamp;
- `priorityHistory`: actor, previous and next priority, event ID and timestamp;
- Mongoose timestamps.

Status transitions are constrained by the administrator controller: `submitted` can move to `in_progress` or `rejected`; `in_progress` can move to `resolved` or `rejected`; terminal states cannot change. Students may edit owned requests only while `submitted`.

Indexes cover owner-plus-time, status/priority/time, and requester-time combinations.

### Comment

`server/src/models/Comment.js` stores:

- `request`: required `MaintenanceRequest` ObjectId;
- `author`: required `User` ObjectId;
- `authorRole`: `student` or `administrator`;
- `content`: required, trimmed, 1–2000 characters;
- Mongoose timestamps.

Indexes support newest-first comment listings by request and lookup by request plus author.

### Notification

`server/src/models/Notification.js` stores:

- `recipient`: required `User` ObjectId;
- `request`: required `MaintenanceRequest` ObjectId;
- `actor`: required `User` ObjectId;
- `type`: `request_created`, `status_changed`, `priority_changed`, or `new_comment`;
- `message`: required, maximum 300 characters;
- `eventKey`: stable event identifier;
- `readAt`: nullable read timestamp;
- `createdAt`.

The unique `{ recipient, eventKey }` index prevents duplicate notifications for the same recipient/event pair. A recipient/read/time index supports unread queries and list ordering.

## Authentication and authorization

Authentication uses a signed JWT with `sub` set to the user ID. `authenticate` verifies the Bearer token, reloads the current user, and adds `req.user` with `id`, `name`, `email`, and `role`.

`authorize(...roles)` performs role checks. The exact role values are `student` and `administrator`.

Public routes:

- `POST /api/v1/auth/register`;
- `POST /api/v1/auth/login`;
- `GET /api/v1/health`.

All request, comment, attachment, administrator, and notification routes require authentication. In addition:

- `/api/v1/requests` routes require `student`;
- `/api/v1/admin` routes require `administrator`;
- notification routes are recipient-scoped without a role restriction;
- owner/student queries include `requester: req.user.id`;
- inaccessible or missing student request IDs use the same 404 convention.

Registration and login attempts use an in-memory IP-based rate limiter: 10 attempts per 15-minute window. This implementation is process-local and is not shared across multiple server instances.

## REST API

Successful responses use `{ data: ... }`. Lists additionally use:

```json
{
  "data": {},
  "pagination": {
    "page": 1,
    "pageSize": 20,
    "total": 0,
    "pages": 0
  }
}
```

Errors use:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Safe message",
    "details": []
  }
}
```

### Authentication

| Method | Route | Access | Request / purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | `{ name, email, password }`; public registration forces the student role |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns the current public user |

Registration/login responses contain:

```json
{
  "data": {
    "user": {
      "id": "ObjectId string",
      "name": "Name",
      "email": "email@example.com",
      "role": "student"
    },
    "token": "JWT"
  }
}
```

`/auth/me` returns `{ data: { user } }`.

### Student maintenance requests

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/requests` | Student | Create submitted request with `{ title, description, location, category }` |
| `GET` | `/api/v1/requests?page=1&pageSize=20` | Student | List only owned requests |
| `GET` | `/api/v1/requests/:id` | Owner student | Retrieve owned request |
| `PATCH` | `/api/v1/requests/:id` | Owner student | Edit title, description, location, or category while submitted |

Request lists support `page` and `pageSize` within the existing shared bounds: page 1–100000 and page size 1–100.

### Administrator operations

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/requests` | Administrator | List/search/filter all requests |
| `PATCH` | `/api/v1/admin/requests/:id` | Administrator | Change status and/or priority |
| `GET` | `/api/v1/admin/dashboard/stats` | Administrator | Aggregate status and priority counts |

Admin list query parameters are `page`, `pageSize`, `status`, `priority`, and `search`. `status` and `priority` have enumerated values. Search is escaped and applied to title, description, and location.

Admin updates accept:

```json
{
  "status": "in_progress",
  "priority": "high",
  "note": "Optional status note"
}
```

Only status changes may include `note`.

The frontend has no direct administrator request-detail endpoint. `getAdminRequest` searches the paginated admin request list for the route ID.

### Comments

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/requests/:id/comments?page=1&pageSize=20` | Owner student | List comments on an owned request |
| `POST` | `/api/v1/requests/:id/comments` | Owner student | Add `{ content }` |
| `GET` | `/api/v1/admin/requests/:id/comments?page=1&pageSize=20` | Administrator | List comments on any request |
| `POST` | `/api/v1/admin/requests/:id/comments` | Administrator | Add `{ content }` |

Comment author and role come from `req.user`, not caller-supplied fields. Listings are newest-first and include the author's public `name`.

### Image attachments

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/requests/:id/attachments` | Owner student, submitted status | Upload images as multipart field `images` |
| `GET` | `/api/v1/requests/:id/attachments/:attachmentId` | Owner student | Retrieve private image |
| `GET` | `/api/v1/admin/requests/:id/attachments/:attachmentId` | Administrator | Retrieve private image |

Uploads use Multer memory storage. The middleware allows only declared JPEG, PNG, GIF, and WebP MIME types; image bytes are checked again by file signature before storage.

Files receive UUID names with a detected extension, restrictive `0o600` permissions, and private metadata in the request. Raw client filenames are not storage paths. The configured directory is not mounted as a public static route.

Defaults are 5 MiB per file and five files per request.

### Notifications

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/notifications?page=1&pageSize=20&unreadOnly=true` | Authenticated recipient | List owned notifications |
| `GET` | `/api/v1/notifications/unread-count` | Authenticated recipient | Return `{ unreadCount }` |
| `PATCH` | `/api/v1/notifications/:id/read` | Authenticated recipient | Mark owned notification read |
| `PATCH` | `/api/v1/notifications/read-all` | Authenticated recipient | Mark owned unread notifications read |

Notification list/update filters include `recipient: req.user.id`. Unknown or another user's notification IDs return `NOTIFICATION_NOT_FOUND` with 404.

`unreadOnly` accepts `true` or `false`. Notification pagination follows the shared page/page-size bounds.

Persistent notification events are:

1. a new maintenance request: every administrator;
2. an actual status change: the request owner;
3. an actual priority change: the request owner;
4. a new student comment: every administrator, the request owner if different, and previous distinct comment authors;
5. a new administrator comment: the request owner and previous distinct comment authors.

For every comment, the commenter is excluded and recipient IDs are deduplicated. Stable event keys include the comment ID, request creation ID, status event ID, or priority event ID. The notification service writes through MongoDB upserts with `$setOnInsert` and the unique recipient/event-key index.

Notification writes and their source request/comment writes are separate operations and are not wrapped in a transaction. Notification write failures are surfaced as API errors. The stable event keys make retries idempotent.

## Validation and errors

Express Validator plus `validateRequest` enforce and report field details. Unsupported body/query fields are rejected where explicit allowlists exist.

The shared error handler normalizes:

- Mongoose validation and cast errors;
- duplicate-key conflicts;
- multipart and file-limit errors;
- malformed JSON;
- application `ApiError` instances;
- unexpected server errors.

Development mode can include a server stack for HTTP 500 errors. Production-safe public errors do not include secrets or storage paths.

## Environment configuration

Server variables from `server/.env.example`:

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `5000` | HTTP port |
| `MONGODB_URI` | Yes | None | MongoDB connection URI |
| `JWT_SECRET` | Yes | None | JWT signing secret, minimum 32 characters |
| `JWT_EXPIRES_IN` | No | `1d` | JWT lifetime |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Exact CORS browser origin |
| `UPLOAD_DIR` | No | `server/uploads` relative to process working directory | Private image directory |
| `MAX_UPLOAD_BYTES` | No | `5242880` | Per-image maximum |
| `MAX_FILES_PER_REQUEST` | No | `5` | Image count maximum |
| `ADMIN_EMAIL` | Provisioning only | Empty | One-time administrator email |
| `ADMIN_PASSWORD` | Provisioning only | Empty | One-time administrator password |

The client recognizes `VITE_API_URL`, defaulting to `http://localhost:5000/api/v1`.

## Administrator provisioning

`npm run create-admin` from `server/` requires `MONGODB_URI`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. It:

- lowercases and trims the configured email;
- refuses an existing student email rather than promoting it;
- makes no credential changes if an administrator already exists;
- creates an administrator with role `administrator`;
- relies on the normal Mongoose save hook to hash the password;
- never logs the password or database error details.

## Design limitations

- Authentication rate limiting is process-local.
- Notifications use HTTP polling every 30 seconds while the browser page is visible; there are no WebSockets or external notification services.
- Upload storage is local disk and therefore assumes a persistent volume and a single-instance layout unless storage is replaced.
- Comment and notification writes are not transactionally atomic.
- The client stores the JWT in local storage and sends it only through the Axios Authorization interceptor.
- The existing suite uses mocks for much of its API integration coverage; it is not a live-MongoDB end-to-end test suite.
