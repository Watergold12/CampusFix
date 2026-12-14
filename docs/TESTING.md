# CampusFix Testing

This document describes the test tools, commands, coverage boundaries, and observed results for the CampusFix repository.

## Automated test layers

### Backend

The backend uses Jest 30 and Supertest 7 under `server/tests/`.

Run from the repository root:

```bash
cd server
npm test
```

The `test` script is:

```json
"test": "jest --runInBand"
```

Backend suites cover:

- versioned health route and shared error handling;
- registration, login, bearer authentication, role authorization, password hashing and auth attempt limits;
- owned request creation/list/read/update behavior and administrator filters/status/priority workflows;
- private image MIME/signature, size/count, ownership and retrieval behavior;
- administrator provisioning validation and idempotence;
- owner/admin comment access and comment validation;
- notification recipient isolation, unread counts and read operations;
- notification event keys and recipient deduplication.

Most backend HTTP tests mock Mongoose models and test controller/middleware behavior through Express and Supertest. The upload suite uses temporary directories. It is integration coverage for the Express application, but it is not a live-MongoDB or full browser end-to-end suite.

### Frontend

The frontend combines the Node built-in test runner with Vitest, jsdom, React Testing Library, and jest-dom.

Run from the repository root:

```bash
cd client
npm test
npm run lint
npm run build
```

The `test` script runs both test layers:

```json
"test": "node --test && vitest run"
```

The Node tests in `client/src/test/auth-api.test.js` and `client/src/test/discussion-api.test.js` verify API wrapper paths, payloads, params, response handling, role helpers, request filtering, image selection and token storage behavior by using the Axios adapter.

The rendered component tests cover:

- comment author/role/time/content display;
- role-specific comment submission;
- comment loading, empty and retry states;
- notification badge/dropdown behavior;
- individual/all read actions;
- role-aware request links;
- notification polling refresh;
- notification empty/error states.

## Observed automated results

The latest observed implementation verification on 2026-12-14 was:

| Check | Result |
| --- | --- |
| `cd server && npm test` | 8 suites passed, 43 tests passed |
| `cd client && npm test` | 9 Node tests passed; 2 Vitest files passed; 8 rendered tests passed |
| `cd client && npm run lint` | Passed |
| `cd client && npm run build` | Passed; Vite production build completed |

These results are a verification snapshot from the implementation session. They should be rerun on the final working tree before submission or a commit.

## Test data and isolation

Backend tests use mock users and ObjectId-shaped test values. Upload tests create temporary directories and clean them after the suite.

The test configuration does not require public credentials or a real administrator account. Administrator provisioning tests inject fake credentials and mock models.

Do not place real names, email addresses, passwords, JWT secrets, MongoDB URIs or private upload files in test fixtures or documentation.

## Manual verification checklist

The following checks were not performed by the automated suite and remain manual verification work:

### Environment and startup

- copy `server/.env.example` to `server/.env`;
- provide a valid `MONGODB_URI` and 32-character-or-longer `JWT_SECRET`;
- start MongoDB;
- start `cd server && npm run dev`;
- start `cd client && npm run dev`;
- verify the frontend URL is allowed by `CLIENT_ORIGIN`.

Do not share or commit real environment values.

### Authentication and roles

- register a student and confirm public registration creates `student`;
- provision an administrator using `server/scripts/createAdmin.js`;
- log in with each role;
- confirm the administrator cannot use public registration to gain administrator access;
- confirm a student cannot open administrator routes or dashboard data;
- confirm an administrator cannot use the student-only route group.

Administrator provisioning use:

```bash
cd server
npm run create-admin
```

This script reads `MONGODB_URI`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`. It is idempotent for existing administrator accounts and does not promote existing student accounts.

### Requests

- create a maintenance request as a student;
- confirm only the owner can read/edit it;
- confirm student editing is allowed only while status is `submitted`;
- search/filter as an administrator;
- change status and priority;
- confirm invalid status transitions return the existing conflict response;
- confirm status and priority history is persisted.

### Images

- select and preview supported images before upload;
- confirm unsupported types and oversized selections are blocked by UI/backend validation;
- upload multiple images to an owned submitted request;
- open images through the protected owner/admin route;
- confirm a different student cannot retrieve private image bytes;
- confirm the upload directory is not publicly exposed.

### Comments

- as the request owner, list and add comments to the own request;
- confirm another student receives 404 or is otherwise prevented from accessing comments on the request;
- add an administrator comment on the request;
- confirm comment timestamps, author name and role snapshot display correctly;
- confirm invalid/empty comments are rejected.

### Notifications

- create a request and confirm administrators receive one notification;
- change status and priority and confirm the request owner receives one notification for each actual change;
- post a student comment and confirm administrators, the owner (if different), and previous distinct commenters receive the agreed recipients;
- post an administrator comment and confirm the owner and previous distinct commenters receive the agreed recipients;
- confirm the commenter receives nothing for their own comment;
- confirm recipient deduplication and event retry do not create duplicates;
- mark individual/all notifications read;
- confirm each account sees only its own notifications.

## Manual verification limitations

The repository does not establish:

- a running MongoDB database;
- deployed frontend/backend URLs;
- production configuration;
- successful browser test sessions with real accounts;
- a live two-student and one-administrator end-to-end scenario;
- actual private upload files or their privacy after deployment.

Those items must not be reported as passed until someone performs and records them.

## Troubleshooting checks

- confirm `/api/v1/health` responds with `{ "data": { "status": "ok" } }`;
- confirm requests include `Authorization: Bearer <token>` when calling protected routes;
- confirm `401` responses clear the browser token;
- confirm `CLIENT_ORIGIN` is an exact origin with no path;
- confirm `VITE_API_URL` points to `/api/v1`;
- inspect the browser Network panel for the existing `{ data, pagination }` or `{ error }` response envelopes;
- rerun lint and build after package or UI changes.
