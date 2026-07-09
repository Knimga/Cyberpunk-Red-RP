// TEMP: hardcoded for pre-deployment dev. Move to Render env vars before public deployment.
// Two fixed user slots. `code` is what's typed on the login screen; `username` is
// what gets attached to messages/sessions once logged in.
export const users = [
  { code: "uREZOoEagbPihQtWHvYV", username: "Evan", isAdmin: true },
  { code: "KhMsWoVKTExMo6az9GzR", username: "Nick", isAdmin: false },
];

export function findUserByCode(code) {
  return users.find((u) => u.code === code) ?? null;
}

export function findUserByUsername(username) {
  return users.find((u) => u.username === username) ?? null;
}

// TEMP: hardcoded dev secret for signing session cookies. Move to a Render env var
// (SESSION_SECRET) before public deployment.
export const SESSION_SECRET = "dev-only-session-secret-change-before-deploy";
