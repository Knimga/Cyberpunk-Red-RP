# Plan: Render Hosting

## Approach
Make the changes described in the spec while keeping `npm run dev` and the local dev experience identical — same commands, same ports, same Docker Postgres. Local `.env` grows to hold the values that used to be hardcoded, but with the exact same values, so nothing about local behavior changes.

## `server/config/users.js`
Replace the hardcoded `users` array and `SESSION_SECRET` with reads from `process.env`:
```js
export const users = [
  { code: process.env.USER_A_CODE, username: process.env.USER_A_USERNAME, isAdmin: process.env.USER_A_ADMIN === "true" },
  { code: process.env.USER_B_CODE, username: process.env.USER_B_USERNAME, isAdmin: process.env.USER_B_ADMIN === "true" },
];
export const SESSION_SECRET = process.env.SESSION_SECRET;
```
No fallback/default values — if these aren't set, auth should fail loudly (missing env var) rather than silently falling back to a guessable default in production.

## `server/.env` / `server/.env.example`
Add `USER_A_CODE`, `USER_A_USERNAME`, `USER_A_ADMIN`, `USER_B_CODE`, `USER_B_USERNAME`, `USER_B_ADMIN`, `SESSION_SECRET` to both. Local `.env` gets the exact values that are currently hardcoded in `users.js` today (same codes, same usernames, same admin assignment, same dev session secret) — so local login/session behavior is unchanged. `.env.example` gets placeholder values documenting the shape.

## `server/index.js`
After the existing API routes, add static-file serving for the built client and an `index.html` fallback for any other GET request (so client-side state/routing isn't broken by a refresh):
```js
app.use(express.static(path.join(__dirname, "../client/dist")));
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, "../client/dist/index.html"));
});
```
This only matters in production — `client/dist` won't exist locally unless someone runs `npm run build`, and local dev never hits these routes since Vite serves the frontend directly on its own port. Mounted after the API routes so it never shadows them.

## Client: relative API paths
`client/src/api/auth.js` and `client/src/api/conversations.js`: change `API_BASE` from `http://localhost:3001/api/...` to just `/api/...`. The `EventSource` URL in `subscribeToEvents` changes the same way.

## `client/vite.config.js`: dev proxy
Add a `server.proxy` entry forwarding `/api` to `http://localhost:3001` (with `changeOrigin: true`, and `ws: true`-equivalent isn't needed since SSE runs over regular HTTP, not WebSockets — Vite's proxy handles streaming responses like SSE fine by default). This is what makes the new relative paths resolve correctly in local dev.

## Explicitly out of scope for this pass
- Actually provisioning the Render service, Postgres add-on, or setting env vars in Render's dashboard — that's a manual dashboard/console task for you, not something to script
- Running migrations against production — manual, after the service exists
- Deleting `server/db/seed.js` — left as unused, per the spec's decision

## Structure
```
server/
  .env                    (edited: new vars, same values as today)
  .env.example             (new)
  config/
    users.js               (edited: reads from process.env)
  index.js                 (edited: static file serving + SPA fallback)
client/
  vite.config.js           (edited: dev proxy)
  src/
    api/
      auth.js               (edited: relative API_BASE)
      conversations.js      (edited: relative API_BASE)
```
