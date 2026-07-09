# Tasks: Render Hosting

## Secrets → env vars
- [x] `server/config/users.js` reads `USER_A_CODE`/`USER_A_USERNAME`/`USER_A_ADMIN`/`USER_B_*`/`SESSION_SECRET` from `process.env`, no hardcoded fallback
- [x] `server/.env` updated with the same values that were previously hardcoded (local behavior unchanged)
- [x] `server/.env.example` created with placeholder values for every var the app needs

## Static file serving
- [x] `server/index.js` serves `client/dist` as static files, with an `index.html` fallback for non-API GET routes, mounted after the API routes

## Startup validation (added during implementation, not in the original plan)
- [x] `server/index.js` checks all required env vars at startup and exits with a clear error if any are missing, instead of relying on downstream libraries (they don't all fail safely — `cookie-parser` silently accepts an `undefined` secret)

## Client relative paths
- [x] `client/src/api/auth.js` — `API_BASE` is relative
- [x] `client/src/api/conversations.js` — `API_BASE` and the SSE `EventSource` URL are relative

## Local dev parity
- [x] `client/vite.config.js` — dev proxy forwards `/api` to `http://localhost:3001`

## Verification
Confirmed directly. Full dev workflow through the new Vite proxy (login, sidebar load, send message, SSE delivery) — verified the login request actually resolved to the relative `http://localhost:5173/api/auth/login`, not a hardcoded absolute URL, with zero failed requests. Production simulation: built the client, ran Express with `NODE_ENV=production`, confirmed `GET /` serves the built `index.html`, a static asset serves correctly, the SPA fallback route returns 200, and the login `Set-Cookie` header includes `Secure` (proving the `NODE_ENV` gate actually fires). Missing-env-var case: initially found that unsetting `SESSION_SECRET` alone did *not* fail (cookie-parser silently accepts `undefined`), so added an explicit startup check in `server/index.js` — retested by temporarily removing `server/.env` entirely and supplying every var except `SESSION_SECRET` via shell env, confirmed it now exits with a clear message and exit code 1. `.env` was restored immediately after. Test conversations created during the dev-workflow check were cleaned up. Boxes below are for you to confirm yourself.
- [ ] `npm run dev` still works exactly as before: login, chat, SSE, dice roller, all conversation types — no regressions from the relative-path change
- [ ] A production build (`npm run build` in `client/`, then `NODE_ENV=production node server/index.js` serving the built `dist`) successfully serves the frontend and API from one origin, login works, cookie is set with `secure`
- [ ] Missing a required env var (e.g. unset `SESSION_SECRET`) fails clearly rather than silently using a bad default
