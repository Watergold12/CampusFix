# CampusFix client

The responsive React client uses Vite, Tailwind CSS, React Router, Axios, and the authenticated `/api/v1` backend.

## Local development

Install dependencies with `npm install`, start the Vite server with `npm run dev`, and use `npm test`, `npm run lint`, and `npm run build` for verification. Set `VITE_API_URL` to override the API origin; the default is `http://localhost:5000/api/v1`.

## Request discussion and notifications

Request details display a paginated discussion. Students use the owner-scoped student comment API, while administrators use the administrator comment API. The client displays author, role, timestamp and content, and provides submission, loading, empty and retryable error states.

The shared application header includes an accessible notification bell with an unread count and a dropdown of recent items. Notifications link to the request using the current user's role-specific route; individual or all notifications can be marked as read. The bell refreshes its unread count every 30 seconds while the document is visible, and refreshes on window focus/visibility changes and when the dropdown opens. It pauses its interval work while the page is hidden and does not use a realtime connection.
