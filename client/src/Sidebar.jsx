import { useEffect, useState } from "react";
import { renameConversation, deleteConversation } from "./api/conversations";
import NewMainStoryModal from "./NewMainStoryModal";

export default function Sidebar({
  conversations,
  selectedConversationId,
  onSelect,
  onNewConvo,
  onConversationCreated,
  isAdmin,
  onRenamed,
  onDeleted,
}) {
  const [openMenuId, setOpenMenuId] = useState(null);
  const [renamingId, setRenamingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [showMainStoryModal, setShowMainStoryModal] = useState(false);

  useEffect(() => {
    if (openMenuId === null) return;
    const close = () => setOpenMenuId(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [openMenuId]);

  function startRename(conversation) {
    setOpenMenuId(null);
    setRenamingId(conversation.id);
    setRenameDraft(conversation.name);
  }

  async function commitRename(id) {
    const name = renameDraft.trim();
    setRenamingId(null);
    if (!name) return;
    await renameConversation(id, name);
    onRenamed();
  }

  async function handleDelete(conversation) {
    setOpenMenuId(null);
    if (!window.confirm(`Delete "${conversation.name}"? This can't be undone.`)) return;
    await deleteConversation(conversation.id);
    onDeleted(conversation.id);
  }

  return (
    <nav id="sidebar">
      <img src="/cyberpunk-red-logo.png" alt="Cyberpunk Red" id="sidebar-logo" />
      <button type="button" id="new-main-story" onClick={() => setShowMainStoryModal(true)}>
        + New Main Story
      </button>
      <button type="button" id="new-convo" onClick={onNewConvo}>
        + New Convo
      </button>
      <ul>
        {conversations.map((c) => (
          <li key={c.id} className={c.id === selectedConversationId ? "selected" : ""}>
            {renamingId === c.id ? (
              <input
                className="rename-input"
                autoFocus
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                onBlur={() => commitRename(c.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitRename(c.id);
                  if (e.key === "Escape") setRenamingId(null);
                }}
              />
            ) : (
              <button type="button" className="conversation-name" onClick={() => onSelect(c.id)}>
                {c.isMainStory && <span className="main-story-icon">📖</span>}
                {c.name}
              </button>
            )}

            <div className="conversation-menu" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="ellipsis"
                onClick={() => setOpenMenuId((current) => (current === c.id ? null : c.id))}
                aria-label="Conversation options"
              >
                &#8942;
              </button>
              {openMenuId === c.id && (
                <div className="menu-popover">
                  <button type="button" onClick={() => startRename(c)}>
                    Rename
                  </button>
                  {isAdmin && (
                    <button type="button" onClick={() => handleDelete(c)}>
                      Delete Convo
                    </button>
                  )}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      {showMainStoryModal && (
        <NewMainStoryModal
          onCancel={() => setShowMainStoryModal(false)}
          onCreated={(id) => {
            setShowMainStoryModal(false);
            onConversationCreated(id);
          }}
        />
      )}
    </nav>
  );
}
