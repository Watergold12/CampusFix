# Code0 Usage

This document records the verifiable Code0 planning and implementation activities for CampusFix. It is based on repository task records, the current Git branch/history, source changes, and command results observed in the development session.

It does not reconstruct hidden prompts, infer deleted conversations, or claim activities that are not present in the repository or verification record.

## Development model

CampusFix was developed through an approval-based Code0 workflow:

1. inspect the relevant repository area;
2. write a phased implementation plan;
3. obtain human approval;
4. execute one recorded task at a time;
5. verify the task where the plan provides commands;
6. mark the task complete with observed evidence.

Four implementation work items are represented in `.code0/tasks/`:

| Work item | Recorded phase titles | Result |
| --- | --- | --- |
| `6b1e8ed264032c355053733e` | Backend foundation/configuration, authentication/authorization, owned requests/admin workflows, private attachments/handoff | Implemented; task record has all phases complete |
| `6b1e970764032c35505377a2` | API/identity foundation, responsive shell/dashboards, request creation/details/images | Implemented; task record has all phases complete |
| `6b1e9bc1d7eb80308e128465` | Administrator provisioning utility | Implemented; task record has the phase complete |
| `6b1ea68964032c35505380af` | Request comments, persistent notifications, frontend discussion/notifications | Implemented; task record has all three phases complete |

These task records link a human-approved plan to the repository. They are development records, not application source and not a substitute for code review or Git history.

## Backend foundation

Work item `6b1e8ed264032c355053733e` established the Express API foundation and maintenance workflows:

- CommonJS Express application and `/api/v1` routing;
- validated environment configuration;
- MongoDB/Mongoose connection lifecycle;
- shared success and error response conventions;
- JWT authentication and exact `student`/`administrator` role checks;
- student-owned request creation/list/read/update;
- administrator request search, filtering and status/priority updates;
- private multipart image storage and protected retrieval;
- Jest/Supertest backend test coverage.

The source and tests in the repository provide the implementation evidence for these features.

## Frontend implementation

Work item `6b1e970764032c35505377a2` established the React application:

- centralized Axios API client and bearer-token interceptor;
- login, registration and session restoration;
- protected role-aware routes;
- responsive shared application shell;
- student and administrator dashboards;
- maintenance request creation and details;
- status/priority updates and protected image UI;
- loading, empty, error and retry states;
- Node API/filter/image helper tests.

## Administrator provisioning

Work item `6b1e9bc1d7eb80308e128465` added `server/scripts/createAdmin.js` and the `create-admin` npm script.

The implementation reads `MONGODB_URI`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, rejects non-administrator email conflicts, does not overwrite an existing administrator, and relies on the existing User Mongoose save hook for bcrypt hashing. Its tests cover validation, idempotence, role assignment and secret-safe logging.

## Comments and notifications

Work item `6b1ea68964032c35505380af` added the current comments and notification feature:

- owner-scoped student comment routes and any-request administrator comment routes;
- a comment author/role snapshot and trimmed content validation;
- paginated comment listings;
- persistent notifications and stable event keys;
- request-created, status-change, priority-change and comment event generation;
- recipient-specific comment notification rules and deduplicated recipients;
- recipient-scoped notification list/count/read APIs;
- a request-details comment section;
- a shared-shell notification bell with polling and read actions;
- React API wrapper, Node, and rendered component tests.

The implementation work was divided into the following recorded tasks:

1. `Implement authorized request comments`;
2. `Implement persistent notification events and APIs`;
3. `Implement comment and notification UI`.

The task record marks all three complete in the repository snapshot.

## Verification performed

The following results were observed during implementation and are safe to record:

| Area | Command | Observed result |
| --- | --- | --- |
| Backend comments | `cd server && npm test` | 6 suites, 35 tests passed |
| Backend notifications | `cd server && npm test` | 8 suites, 43 tests passed |
| Frontend | `cd client && npm test` | 9 Node tests passed and 8 rendered Vitest tests passed |
| Frontend lint | `cd client && npm run lint` | Passed |
| Frontend build | `cd client && npm run build` | Passed |
| Backend regression | `cd server && npm test` | 8 suites, 43 tests passed |
| Diff whitespace | `git diff --check` | Passed |

The 43-test backend count is a later verified snapshot than the 35-test comments-only snapshot. The 9-Node/8-rendered frontend count is the later observed result after rendered notification tests were completed.

A helper-based read-only backend security review reported no actionable findings at the time. A later frontend security review helper failed and could not complete. Neither review substitutes for an independent security assessment or a live deployment test.

## Git context

The recent repository history observed while documenting the project included:

```text
3a8e56c Merge pull request #1 from Watergold12/code0/campusfix-backend-architecture
36f321b feat: administrator account script implemented
c176cfb feat: implement CampusFix frontend
38f0bfa feat: implement CampusFix backend
3bd16c3 first commit
```

The current development branch used for comments and notifications is:

```text
code0/campusfix-comments-notifications
```

The `.code0/tasks/6b1ea68964032c35505380af.md` record marks:

- request comments complete;
- persistent notifications complete;
- frontend discussion and notifications complete.

Do not describe these records or an uncommitted working tree as evidence that feature commits have been merged or pushed.

## Development boundaries

Code0 changes did not establish:

- a production deployment;
- production URLs or environments;
- live MongoDB state;
- real account credentials;
- end-to-end browser verification with real student/admin accounts;
- private upload contents;
- a production CI workflow.

The repository's automated tests and source are the evidence for implementation. Manual browser and database verification remain separate tasks.

## Handoff documents

The repository contains `CampusFix_Code0_Daily_Handoff_2026-12-13.md`. It was inspected as historical context, but it describes frontend work as not started on a previous date and is not used as the source of truth for the current implementation. The current source, later task record, package manifests, and test files are the authoritative documentation inputs.
