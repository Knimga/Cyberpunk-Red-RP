import { useEffect, useRef, useState } from "react";
import {
  getMessages,
  sendMessage,
  createConversation,
  requestReply,
  subscribeToEvents,
} from "./api/conversations";
import AnimatedGMReply from "./AnimatedGMReply";

// Renders **bold** and *italic* asterisk markup as <strong>/<em> instead of
// showing the literal asterisks. Not full markdown — just what the DM's
// narration actually uses.
function formatContent(text) {
  const parts = text.split(/(\*\*[^*]+?\*\*|\*[^*]+?\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export default function ChatView({ username, conversationId, myCharacterName, onConversationCreated, onActivity }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState(null);
  const [awaitingReply, setAwaitingReply] = useState(false);
  // GM messages that arrived live over SSE this session — only these get
  // the typewriter/fade-in animation. History loaded on mount or on a
  // conversation switch renders instantly, so revisiting a long
  // conversation never forces a replay.
  const [liveMessageIds, setLiveMessageIds] = useState(() => new Set());
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    // Reset local state on every conversation switch (including to "none
    // selected") before (re)establishing history + SSE for the new id.
    setMessages([]);
    setAwaitingReply(false);
    setNotice(null);
    setLiveMessageIds(new Set());

    if (!conversationId) return;

    // `cancelled` guards against React StrictMode's dev-only double-invoke
    // (mount -> cleanup -> mount): without it, cleanup can run before this
    // async function reaches subscribeToEvents(), leaking the first
    // EventSource connection and causing every message to arrive twice. Also
    // guards against a fast conversation switch resolving after a newer one.
    let cancelled = false;
    let unsubscribe = () => {};

    (async () => {
      const history = await getMessages(conversationId);
      if (cancelled) return;
      setMessages(history);

      unsubscribe = subscribeToEvents(conversationId, (message) => {
        setMessages((prev) => [...prev, message]);
        if (message.role === "assistant") {
          setAwaitingReply(false);
          setLiveMessageIds((prev) => new Set(prev).add(message.id));
        }
        onActivity?.();
      });
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, awaitingReply]);

  // Auto-grow the textarea to fit its content; CSS max-height + overflow-y
  // takes over once it hits the cap.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [draft]);

  const lastMessage = messages[messages.length - 1];
  const dmCanRespond = !lastMessage || lastMessage.role !== "assistant";

  async function handleSend(e) {
    e.preventDefault();
    const content = draft.trim();
    if (!content) return;
    setDraft("");
    setNotice(null);

    if (!conversationId) {
      try {
        const { id } = await createConversation(content);
        onConversationCreated(id);
      } catch (err) {
        setNotice(err.message);
        setDraft(content);
      }
      return;
    }

    await sendMessage(conversationId, content);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  }

  async function handleAskDm() {
    setNotice(null);
    setAwaitingReply(true);
    try {
      // Resolves as soon as the server accepts the request (202) — the
      // actual reply is generated in the background and arrives later over
      // SSE, which is what actually clears awaitingReply (see the
      // subscribeToEvents callback above). Only clear it here on failure.
      await requestReply(conversationId);
    } catch (err) {
      setNotice(err.message);
      setAwaitingReply(false);
    }
  }

  return (
    <section id="chat">
      <div className="chat-inner">
        <ul id="messages">
          {messages.map((m) => (
            <li key={m.id} className={m.role}>
              <span className="sender">{m.sender}</span>
              <div className="bubble">
                {m.role === "assistant" && liveMessageIds.has(m.id) ? (
                  <AnimatedGMReply text={m.content} />
                ) : (
                  formatContent(m.content)
                )}
              </div>
            </li>
          ))}
          {awaitingReply && (
            <li className="pending">
              <span className="spinner" aria-label="Waiting for the DM" />
            </li>
          )}
          <div ref={bottomRef} />
        </ul>

        {notice && <p role="alert">{notice}</p>}

        <form onSubmit={handleSend}>
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={conversationId ? `Message as ${myCharacterName ?? username}` : "+ New Convo"}
            rows={1}
          />
          <button type="submit" disabled={!draft.trim()}>
            Send
          </button>
        </form>

        {conversationId && (
          <button type="button" onClick={handleAskDm} disabled={!dmCanRespond || awaitingReply}>
            {awaitingReply ? "Asking the DM..." : "Ask the DM"}
          </button>
        )}
      </div>
    </section>
  );
}
