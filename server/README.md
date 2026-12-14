# CampusFix API

The backend is a CommonJS Express REST API backed by MongoDB/Mongoose. It exposes `/api/v1` routes and requires Node.js plus a running MongoDB instance.

## Local setup

1. Copy `.env.example` to `.env` and set a random `JWT_SECRET` of at least 32 characters.
2. Set `MONGODB_URI` to the development database and `CLIENT_ORIGIN` to the exact frontend origin.
3. Run `npm install`, `npm run dev`, and `npm test` from this directory.

Configuration:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | HTTP listen port (default `5000`) |
| `MONGODB_URI` | MongoDB connection URI |
| `JWT_SECRET` | HS256 signing secret, at least 32 characters |
| `JWT_EXPIRES_IN` | JWT lifetime accepted by `jsonwebtoken` (default `1d`) |
| `CLIENT_ORIGIN` | Single allowed browser origin (default `http://localhost:5173`) |
| `UPLOAD_DIR` | Private local directory for generated image files |
| `MAX_UPLOAD_BYTES` | Maximum size per image (default 5 MiB) |
| `MAX_FILES_PER_REQUEST` | Maximum images attached to one request (default 5) |

Never commit `.env` or use the example secret outside local development. Ensure the upload directory is persistent, private, backed up appropriately, and not mapped to a static web route. Local disk storage is for a single-instance deployment; multi-instance deployments should replace it with private object storage.

## Provision the first administrator

Administrator creation is intentionally not available through public registration. From the `server/` directory, set `MONGODB_URI`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the environment (or in the ignored `.env` file). For example, after putting those values in `server/.env`, run:

```sh
npm run create-admin
```

`ADMIN_EMAIL` must be a valid email address and is normalized to lowercase. `ADMIN_PASSWORD` must be 10–128 characters, matching the public account password bounds. The script creates an account with the `administrator` role, using the existing User model's bcrypt save hook. If that email already belongs to an administrator, the command makes no changes; if it belongs to a student, the script refuses without promoting the account or changing credentials. Output never includes the password. Keep the environment secret out of shell history and logs; unset both administrator variables after provisioning.

## Authentication

Register and log in using JSON. Include the returned bearer token in `Authorization: Bearer <token>` on protected routes. Public registration creates students only; administrator accounts must be provisioned by a trusted operator.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Create student account (`name`, `email`, `password`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate (`email`, `password`) |
| `GET` | `/api/v1/auth/me` | Authenticated | Read current account |

Auth responses include `{ "data": { "user": { "id", "name", "email", "role" }, "token": "..." } }`. Password hashes are excluded from normal reads and API responses.

## Maintenance requests

Student request creation accepts only `title`, `description`, `location`, and `category`. The server assigns owner, initial `submitted` status, and default `medium` priority. Students can list and read only their own requests and edit only their own requests still in `submitted` status.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/v1/requests` | Student | Create a request |
| `GET` | `/api/v1/requests?page=1&pageSize=20` | Student | List own requests |
| `GET` | `/api/v1/requests/:id` | Owner student | Read own request |
| `PATCH` | `/api/v1/requests/:id` | Owner student | Edit allowed fields while submitted |
| `POST` | `/api/v1/requests/:id/attachments` | Owner student | Upload multipart field `images` |
| `GET` | `/api/v1/requests/:id/attachments/:attachmentId` | Owner student | Retrieve attachment |

## Administrator

All `/api/v1/admin` routes require a valid administrator token. Request list supports bounded `page` (1–100000), `pageSize` (1–100), `status`, `priority`, and escaped text `search` filters. Status can move from `submitted` to `in_progress` or `rejected`, and from `in_progress` to `resolved` or `rejected`; terminal states cannot transition. Each status transition records actor, previous/new status, optional note, and timestamp.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/admin/requests` | Search/filter/paginate all requests |
| `PATCH` | `/api/v1/admin/requests/:id` | Change status and/or priority |
| `GET` | `/api/v1/admin/requests/:id/attachments/:attachmentId` | Retrieve an attachment |
| `GET` | `/api/v1/admin/dashboard/stats` | Total and grouped status/priority counts |

## Request comments

Students can read and comment on their own requests; administrators can read and comment on any existing request. The server records the authenticated author's ID and role, trims comment content (1–2000 characters), and returns comment lists newest-first with `page` (1–100000) and `pageSize` (1–100). The author response includes only the public name.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/v1/requests/:id/comments?page=1&pageSize=20` | Owner student | List comments |
| `POST` | `/api/v1/requests/:id/comments` | Owner student | Add `{ "content": "..." }` |
| `GET` | `/api/v1/admin/requests/:id/comments?page=1&pageSize=20` | Administrator | List comments |
| `POST` | `/api/v1/admin/requests/:id/comments` | Administrator | Add `{ "content": "..." }` |

## In-app notifications

Notifications are stored in MongoDB with a recipient, request, actor, event type, message, event key, and nullable `readAt`. A unique `(recipient, eventKey)` index and `$setOnInsert` upserts make event delivery idempotent. Request creation notifies administrators; actual status or priority changes notify the request owner. For a student comment, all administrators, the different request owner, and previous distinct comment authors are notified. For an administrator comment, the owner and previous distinct comment authors are notified. The commenter is always excluded and recipient IDs are deduplicated.

Every notification endpoint requires authentication and scopes its query/update to the current recipient; inaccessible IDs return `404`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/notifications?page=1&pageSize=20&unreadOnly=true` | List notifications; `unreadOnly` may be `true` or `false` |
| `GET` | `/api/v1/notifications/unread-count` | Return `{ "data": { "unreadCount": 0 } }` |
| `PATCH` | `/api/v1/notifications/:id/read` | Mark one owned notification as read |
| `PATCH` | `/api/v1/notifications/read-all` | Mark all current user's unread notifications as read |

Request/comment writes and notification upserts are separate database operations, not a transaction. If a notification write fails, the API reports an error; retrying the source event uses the same event key and does not create duplicates.

## Validation and errors

Successful responses use a `data` object; paginated lists also include `pagination`. Errors use `{ "error": { "code": "...", "message": "...", "details": [] } }`. Invalid input returns `400`, absent/inaccessible records return `404`, unauthenticated requests return `401`, role denials return `403`, rate limits return `429`, conflicts return `409`, and oversized uploads return `413`. Error details contain safe field names and messages, not database or filesystem internals.

Images are accepted only as JPEG, PNG, GIF, or WebP, with bounded upload size/count and both MIME allowlisting and content-signature checks. Files receive generated names, restrictive permissions and private metadata; raw paths and client filenames are never used as storage paths. Retrieval is authenticated and checks the owning request (or administrator role); there is no public/static uploads route.
