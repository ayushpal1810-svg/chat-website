'use client';

import { useEffect, useRef, useState } from 'react';

const TYPING_REFRESH_MS = 2000;
const TYPING_IDLE_MS = 2500;

export default function MessageInput({ onSend, onTyping, disabled }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const textareaRef = useRef(null);
  const lastTypingSent = useRef(0);
  const idleTimer = useRef(null);
  const onTypingRef = useRef(onTyping);

  useEffect(() => {
    onTypingRef.current = onTyping;
  }, [onTyping]);

  // Tell the other side we stopped typing when this input goes away (e.g. switching chats).
  useEffect(
    () => () => {
      clearTimeout(idleTimer.current);
      if (lastTypingSent.current) onTypingRef.current?.(false);
    },
    []
  );

  function resize() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }

  function stopTyping() {
    clearTimeout(idleTimer.current);
    if (lastTypingSent.current) {
      lastTypingSent.current = 0;
      onTyping?.(false);
    }
  }

  function handleChange(e) {
    setText(e.target.value);
    resize();
    if (!onTyping || !e.target.value) return;

    const now = Date.now();
    if (now - lastTypingSent.current > TYPING_REFRESH_MS) {
      lastTypingSent.current = now;
      onTyping(true);
    }
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, TYPING_IDLE_MS);
  }

  async function submit() {
    const content = text.trim();
    if (!content || sending || disabled) return;

    setSending(true);
    setError('');
    stopTyping();
    try {
      await onSend(content);
      setText('');
      requestAnimationFrame(resize);
    } catch (err) {
      setError(err.message || 'Could not send your message.');
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }

  function handleKeyDown(e) {
    // Enter sends, Shift+Enter inserts a new line. Ignore Enter while an IME is composing.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  return (
    <div className="composer">
      {error && (
        <p className="composer-error" role="alert">
          {error}
        </p>
      )}
      <div className="composer-row">
        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={2000}
          placeholder="Write a message"
          aria-label="Write a message"
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
        />
        <button
          className="btn btn-primary"
          onClick={submit}
          disabled={disabled || sending || !text.trim()}
        >
          Send
        </button>
      </div>
    </div>
  );
}
