# Plan: Access Codes

## Approach
- Bootstrap `server/` (Node + Express) and `client/` (React + Vite) as two independent packages in the repo root. No monorepo tooling yet — keep it simple.
- Codes/usernames live in `server/config/users.js`, committed to the repo, clearly marked as temporary.
- Auth is cookie-based: a signed, httpOnly session cookie set on successful login, checked on subsequent requests. No session store needed — the cookie itself carries the username, signed with a server-side secret so it can't be forged.

## Security: server is the enforcement boundary
- The client hiding/showing `LoginScreen` is a UX convenience only — it does **not** protect anything by itself, since any client-side gate can be bypassed by hitting the API directly or navigating straight to a URL.
- Real protection lives in `middleware/requireAuth.js`: **every** non-auth route (this and all future routes — chat, conversations, SSE) must be wired through it. A request without a valid signed session cookie gets a 401 from the server, regardless of what URL or client state the request came from.
- This spec only produces the login/me routes, but `requireAuth` is built now specifically so later specs (chat, conversations) have no way to add a route that skips it.

## Backend
- `server/config/users.js`
  - Exports two records: `{ code, username }` for User A and User B.
  - Top-of-file comment: `// TEMP: hardcoded for pre-deployment dev. Move to Render env vars before public deployment.`
- `POST /api/auth/login`
  - Body: `{ code }`
  - Looks up code in `users.js`. Match → sets signed cookie (`cookie-parser` with a secret) containing the username; responds `{ username }`.
  - No match → 401, `{ error: "Invalid code" }`.
- `GET /api/auth/me`
  - Reads the signed cookie. Valid → `{ username }`. Missing/invalid → 401.
  - Used on app load so refresh doesn't force re-entering the code, and so the frontend can decide whether to show `LoginScreen`.
- `middleware/requireAuth.js`
  - Validates the session cookie, attaches `req.user = { username }`, 401s otherwise.
  - Not wired to any protected route yet (no other routes exist besides auth itself) — built now as the reusable gate every future route mounts behind.
- Cookie: httpOnly, signed, `sameSite=lax`, ~30 day maxAge, `secure` flag conditional on `NODE_ENV=production` (no HTTPS locally).

## Frontend
- `client/src/LoginScreen.jsx` — code input + submit button + inline error on 401.
- `client/src/api/auth.js` — `login(code)` and `me()` fetch wrappers, `credentials: 'include'` so the cookie round-trips.
- `client/src/App.jsx` — on mount, calls `me()`. 200 → skip straight past login, hold `{ username }` in state. 401 → show `LoginScreen`. On successful login, same state update.
- No chat UI yet — post-login state is a placeholder ("Logged in as {username}") until the chat spec is implemented. Since there's only one client-side view at this stage, there's no route to directly navigate to yet; this matters more once conversation routes exist, and `requireAuth` on the backend is what will actually protect those.

## Explicitly out of scope for this pass
- Showing which user slot is already taken (open question, not required for MVP)
- Logout (not in the spec's requirements)
- Moving codes to Render env vars (deferred until deployment, per [access-codes.md](access-codes.md) decision)

## Structure
```
server/
  package.json
  index.js
  config/
    users.js
  routes/
    auth.js
  middleware/
    requireAuth.js
client/
  package.json
  src/
    App.jsx
    LoginScreen.jsx
    api/
      auth.js
```

## Dependencies
- server: `express`, `cookie-parser`, `cors`
- client: `react`, `react-dom`, `vite` (dev server + build — CRA is deprecated, Vite is the standard modern choice)
