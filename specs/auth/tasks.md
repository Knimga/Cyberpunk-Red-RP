# Tasks: Access Codes

## Backend scaffolding
- [x] `server/` package.json + `express`, `cookie-parser`, `cors` installed
- [x] `server/index.js` — Express app, cookie-parser wired in, listens on a port

## Auth logic
- [x] `server/config/users.js` — two hardcoded `{ code, username }` records, with the TEMP/migrate-to-env-vars comment
- [x] `server/middleware/requireAuth.js` — validates signed session cookie, sets `req.user`, 401s on failure
- [x] `server/routes/auth.js` — `POST /api/auth/login` (sets cookie on valid code, 401 on invalid)
- [x] `server/routes/auth.js` — `GET /api/auth/me` (returns username from cookie, 401 if absent/invalid)

## Frontend scaffolding
- [x] `client/` — Vite + React app initialized
- [x] `client/src/api/auth.js` — `login(code)` / `me()` fetch helpers (`credentials: 'include'`)

## Frontend auth flow
- [x] `client/src/LoginScreen.jsx` — code input, submit, inline error on invalid code
- [x] `client/src/App.jsx` — calls `me()` on mount; renders `LoginScreen` or logged-in placeholder based on result

## Verification
Confirmed via curl against the running server (login sets cookie, `/me` returns the right username with it and 401s without it, invalid code 401s). Browser-based checks below are for you to confirm:
- [x] Valid code for each user logs in and shows the correct username
- [x] Invalid code shows an error and does not proceed
- [x] Refreshing the page after login stays logged in (session cookie persists)
- [x] Both users can be logged in simultaneously from two separate browser sessions (e.g. one normal, one incognito)
- [x] Hitting `GET /api/auth/me` directly (e.g. curl, no cookie) returns 401 — confirms the server, not just the client UI, enforces auth
