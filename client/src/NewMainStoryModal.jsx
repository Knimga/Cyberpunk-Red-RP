import { useEffect, useState } from "react";
import { listUsers } from "./api/auth";
import { createMainStory } from "./api/conversations";

function capitalize(name) {
  const trimmed = name.trim();
  if (!trimmed) return trimmed;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export default function NewMainStoryModal({ onCreated, onCancel }) {
  const [roster, setRoster] = useState([]);
  const [names, setNames] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    listUsers().then(setRoster);
  }, []);

  const allFilled = roster.length > 0 && roster.every((u) => names[u.username]?.trim());

  async function handleSubmit(e) {
    e.preventDefault();
    if (!allFilled) return;
    setSubmitting(true);
    setError(null);
    try {
      const characterNames = Object.fromEntries(
        Object.entries(names).map(([username, name]) => [username, capitalize(name)]),
      );
      const conversation = await createMainStory(characterNames);
      onCreated(conversation.id);
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <h2>New Main Story</h2>
        <p className="modal-subtitle">
          Character names are locked in once this story begins.
        </p>
        <form onSubmit={handleSubmit}>
          {roster.map((u) => (
            <label key={u.username}>
              Character name for {u.username}
              <input
                value={names[u.username] ?? ""}
                onChange={(e) => setNames((prev) => ({ ...prev, [u.username]: e.target.value }))}
                autoFocus={roster[0]?.username === u.username}
              />
            </label>
          ))}
          {error && <p role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" disabled={!allFilled || submitting}>
              {submitting ? "Starting..." : "Begin"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
