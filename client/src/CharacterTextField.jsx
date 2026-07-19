import { useState } from "react";

const MAX_LENGTH = 500;

export default function CharacterTextField({ conversationId, label, placeholder, value, onSave, onSaved }) {
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  function expand() {
    setDraft(value ?? "");
    setError(null);
    setExpanded(true);
  }

  function cancel() {
    setExpanded(false);
    setError(null);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await onSave(conversationId, draft);
      setExpanded(false);
      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (!expanded) {
    return (
      <div className="character-text-field">
        <button type="button" className="field-toggle" onClick={expand}>
          {label}
        </button>
      </div>
    );
  }

  return (
    <div className="character-text-field expanded">
      <textarea autoFocus maxLength={MAX_LENGTH} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder} />
      <div className="field-meta">
        <span className={draft.length >= MAX_LENGTH ? "at-limit" : ""}>
          {draft.length} / {MAX_LENGTH}
        </span>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="field-actions">
        <button type="button" onClick={cancel} disabled={saving}>
          Cancel
        </button>
        <button type="button" onClick={save} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </div>
  );
}
