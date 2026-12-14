# CampusFix

CampusFix is a campus maintenance management application. Students can report and track maintenance requests, attach images, and discuss updates. Administrators can search and manage requests, update status and priority, and communicate with request owners. Persistent in-app notifications keep relevant participants informed.

## Features

- Student registration and login with JWT authentication.
- Role-protected student and administrator workspaces.
- Request creation, owner-only tracking/editing, administrator search and status/priority management.
- Private image attachments with authenticated retrieval.
- Paginated request comments with student ownership and administrator access rules.
- Persistent, recipient-scoped notifications for request creation, changes, and comments.
- Responsive React interface with search/filter controls and loading, empty, and error states.

## Technology

- **Client:** React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Lucide React.
- **Server:** Node.js, Express 5, MongoDB, Mongoose 9, JWT, bcryptjs, Multer.
- **Tests:** Jest and Supertest on the server; Node's test runner, Vitest, jsdom, and React Testing Library on the client.

## Requirements

- Node.js and npm.
- MongoDB, available locally or through a MongoDB connection URI.

## Run locally

### 1. Configure and start the API

From the repository root:

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` and set `MONGODB_URI` and a private `JWT_SECRET` of at least 32 characters. Keep `.env` out of version control. `CLIENT_ORIGIN` defaults to `http://localhost:5173`; the server defaults to port `5000`.

Start the API:

```bash
npm run dev
```

The health endpoint is `http://localhost:5000/api/v1/health`.

### 2. Start the web client

In a second terminal, from the repository root:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The client defaults to `http://localhost:5000/api/v1`; set `VITE_API_URL` if the API is hosted elsewhere.

For the full environment variable table, upload storage guidance, and administrator provisioning instructions, see [the server README](server/README.md).

## Tests and checks

Run the backend and client checks from their respective package directories:

```bash
cd server && npm test
cd ../client && npm test
npm run lint
npm run build
```

The latest recorded implementation checks passed: backend **8 suites / 43 tests**; client **9 Node tests and 8 rendered tests**; client lint and production build passed. See [Testing and verification](docs/TESTING.md) for what those checks cover and which manual checks remain outstanding.

## Documentation

- [Architecture and API reference](docs/ARCHITECTURE.md)
- [Testing and verification](docs/TESTING.md)
- [Code0 development activity](docs/CODE0_USAGE.md)
- [Backend setup and API guide](server/README.md)
- [Frontend development notes](client/README.md)
