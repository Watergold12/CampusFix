# CampusFix --- Code0 Development Handoff

**Date:** 13 December 2026\
**Branch:** `code0/campusfix-comments-notifications`\
**Purpose:** Record today's completed work and provide a reliable
handoff for continuing tomorrow.

------------------------------------------------------------------------

## 1. Current project state

CampusFix is a campus maintenance issue reporting and management
application.

The existing application includes:

-   React frontend with student and administrator dashboards.
-   Express and MongoDB backend.
-   Student registration and login with JWT authentication.
-   Role-protected administrator access.
-   Maintenance request creation, viewing, editing and administration.
-   Image uploads and protected attachment retrieval.
-   Administrator provisioning utility.

The comments and notifications work is being developed on a separate
feature branch:

`code0/campusfix-comments-notifications`

The feature branch was updated with `main` before Code0 began
implementing the new features. This was intentional: the feature branch
now has the latest integrated backend and frontend baseline, reducing
the chance of later merge conflicts.

### Branch history observed today

-   `main` was updated from the merged backend/frontend pull request.
-   The feature branch was switched to and updated from `main`.
-   The merge commit observed was `3a8e56c`
    (`Merge pull request #1 from Watergold12/code0/campusfix-backend-architecture`).
-   At the last check, the current branch was
    `code0/campusfix-comments-notifications`.

Do not assume the feature branch has been pushed after today's new
changes. Verify Git status and remote state before committing or
pushing.

------------------------------------------------------------------------

## 2. Code0 work completed today

### Phase 1 --- Request comments

**Status: Implemented and independently verified.**

Code0 implemented request comments with the following behavior:

-   Students can list and create comments only on their own maintenance
    requests.
-   Administrators can list and create comments for any existing
    request.
-   Comment authorship is taken from the authenticated user, not
    caller-supplied author fields.
-   The author's role is stored with the comment.
-   Comment content is trimmed and validated.
-   Comment listings are paginated.
-   Comment routes use the existing authentication, authorization,
    validation and request-ID handling conventions.

Files added or changed included:

``` text
server/src/models/Comment.js
server/src/controllers/commentController.js
server/src/validators/commentValidators.js
server/src/routes/requestRoutes.js
server/src/routes/adminRoutes.js
server/tests/comments.test.js
```

**Independent verification performed:**

-   6 test suites passed.
-   35 tests passed.
-   `git diff --check` passed.

The test suites included the existing authentication, app, request and
upload tests, plus the new comments tests and administrator provisioning
tests.

### Phase 2 --- Persistent notifications

**Status: Implemented and independently verified.**

Code0 implemented database-backed in-app notification infrastructure and
connected notification creation to the relevant backend events.

Implemented behavior:

-   Notify administrators when a new maintenance request is created.
-   Notify the request owner when request status actually changes.
-   Notify the request owner when request priority actually changes.
-   Generate comment notifications using the agreed recipient rules.
-   Exclude the person who created the comment.
-   Deduplicate recipients for a comment event.
-   Use stable event keys and a unique recipient/event key to make
    notification creation idempotent.
-   Provide recipient-scoped notification listing, unread count and read
    operations.
-   Prevent users from reading or changing another user's notifications.
-   Persist notifications in MongoDB.
-   Update backend documentation with event recipient rules and API
    contracts.

**Agreed comment notification recipient rules:**

-   When a student comments: notify all administrators, the request
    owner and previous distinct commenters, excluding the current
    commenter.
-   When an administrator comments: notify the request owner and
    previous distinct commenters, excluding the current commenter.
-   Deduplicate recipients so each person receives at most one
    notification for the comment event.

**Files added or changed included:**

``` text
server/src/models/Notification.js
server/src/services/notificationService.js
server/src/controllers/notificationController.js
server/src/validators/notificationValidators.js
server/src/routes/notificationRoutes.js
server/src/routes/index.js
server/src/controllers/requestController.js
server/src/controllers/adminController.js
server/src/models/MaintenanceRequest.js
server/src/routes/requestRoutes.js
server/src/routes/adminRoutes.js
server/tests/notifications.test.js
server/tests/notificationService.test.js
server/tests/requests.test.js
server/README.md
```

**Independent verification performed:**

-   8 test suites passed.
-   43 tests passed.
-   `git diff --check` passed.

Code0 also ran a read-only security review. Its report stated that it
found **no actionable issues**.

The notification implementation task was reported as implemented, but
Code0 could not mark the task complete in its panel because its daily
tool-call limit had been reached. Independent test execution confirmed
the backend test results.

------------------------------------------------------------------------

## 3. Frontend phase --- Not started

### Phase 3 --- Frontend discussion and notifications UI

**Status: Not started.**

The user attempted to run this phase today. Code0 reported that the
required Code0 task tool was unavailable because the daily tool-call
limit had been reached. It explicitly reported that **no frontend
changes were made**.

The task is expected to become runnable after the tool limit resets.

Planned frontend work:

-   Add comment API wrappers using the existing Axios client.
-   Add notification API wrappers using the existing Axios client.
-   Add a comment section to the request details page.
-   Fetch and display paginated comments.
-   Display author, role snapshot, timestamp and comment content.
-   Validate and submit new comments.
-   Add a notification bell to the shared application shell.
-   Display an unread notification count.
-   Add an accessible notification dropdown.
-   Support marking an individual notification as read.
-   Support marking all notifications as read.
-   Navigate to the associated request when a notification is selected.
-   Use role-aware request detail routes:
    -   Students: `/requests/:id`
    -   Administrators: `/admin/requests/:id`
-   Add loading, empty, error and retry states.
-   Poll periodically (the plan suggested approximately every 30
    seconds) while the application is visible, and pause polling while
    hidden.
-   Add rendered component tests using Vitest, jsdom and React Testing
    Library.
-   Retain the existing Node-based frontend test suite as part of the
    overall `npm test` script.
-   Update frontend documentation and responsive styles.

**Do not claim that frontend comments or notifications are implemented
yet.**

------------------------------------------------------------------------

## 4. Verification record

  -----------------------------------------------------------------------
  Check                                            Latest verified result
  ------------------------------ ----------------------------------------
  Backend tests after comments                             35 passed / 35

  Backend tests after                                      43 passed / 43
  notifications                  

  Backend test suites after                                  8 passed / 8
  notifications                  

  Backend `git diff --check`                                       Passed

  Code0 security review                     No actionable issues reported

  Frontend                                                    Not started
  comments/notifications         
  implementation                 

  Frontend tests for new                 Not run; UI work has not started
  features                       

  Full manual end-to-end test of                           Still required
  comments/notifications         
  -----------------------------------------------------------------------

The 43 passing backend tests are the latest independently executed test
result. Run them again before merging or submitting.

------------------------------------------------------------------------

## 5. Git and working-tree notes

The feature branch is:

``` bash
code0/campusfix-comments-notifications
```

The latest observed `git status --short` during the backend work showed
modifications and new files for comments and notifications, including:

``` text
 M server/README.md
 M server/src/controllers/adminController.js
 M server/src/controllers/requestController.js
 M server/src/models/MaintenanceRequest.js
 M server/src/routes/adminRoutes.js
 M server/src/routes/index.js
 M server/src/routes/requestRoutes.js
 M server/tests/requests.test.js
?? server/src/controllers/commentController.js
?? server/src/controllers/notificationController.js
?? server/src/models/Comment.js
?? server/src/models/Notification.js
?? server/src/routes/notificationRoutes.js
?? server/src/services/
?? server/src/validators/commentValidators.js
?? server/src/validators/notificationValidators.js
?? server/tests/comments.test.js
?? server/tests/notificationService.test.js
?? server/tests/notifications.test.js
```

A Code0 task-plan file was also untracked at the time:

``` text
.code0/tasks/6b1ea68964032c35505380af.md
```

Recheck the current status; the list above is a snapshot from earlier
today, not a claim about the current working tree.

### Uploaded-file housekeeping

Earlier inspection showed a tracked uploaded image:

``` text
server/uploads/1f327ff4-590a-4430-84be-b47c736d0069.png
```

and:

``` text
server/uploads/.gitkeep
```

Before pushing or submitting, determine whether the PNG is a test
fixture or real uploaded data. Uploaded user files should generally not
be committed; normally only `.gitkeep` should be tracked in the uploads
directory. Do not delete it until its purpose is established.

Never commit `.env`, credentials, private uploads, `node_modules` or
generated build output.

------------------------------------------------------------------------

## 6. Instructions for continuing tomorrow

1.  Open the CampusFix repository.
2.  Confirm the current branch is
    `code0/campusfix-comments-notifications`.
3.  Check `git status` and preserve all uncommitted work.
4.  Return to the existing Code0 plan/work item for **Frontend
    discussion and notifications UI**. Do not create a duplicate task
    tree.
5.  Retry Phase 3 after the Code0 daily tool-call limit resets.
6.  Let Code0 implement the frontend task.
7.  Independently run the backend tests, frontend tests, lint and
    production build.
8.  Manually test comments and notifications using two student accounts
    and an administrator account.
9.  Verify that users cannot access another user's comments or
    notifications.
10. Review upload tracking, secrets, documentation and Git history
    before committing and pushing.
11. Merge the feature branch into `main` only after the complete feature
    is verified.

Suggested verification commands after Phase 3:

``` bash
echo "=====Backend tests====="
cd server && npm test

echo "=====Frontend tests====="
cd ../client && npm test

echo "=====Frontend lint====="
npm run lint

echo "=====Frontend production build====="
npm run build

echo "=====Git whitespace check====="
cd .. && git diff --check

echo "=====Git status====="
git status --short
```

------------------------------------------------------------------------

## 7. Important handoff summary

**Completed today:** Backend request comments and persistent in-app
notification infrastructure, including notification event generation,
recipient rules, recipient-scoped APIs, tests and backend documentation.
The latest independent backend verification was 43 tests passing across
8 suites.

**Not completed today:** Frontend comments and notification UI. Code0
stopped before making frontend changes because its daily tool-call limit
was reached.

**Next action:** Resume the existing Code0 Phase 3 task after the daily
limit resets. Continue on `code0/campusfix-comments-notifications`.

This document records the work and observed results from 13 December
2026. Re-run checks rather than assuming the working tree or test state
has remained unchanged.
