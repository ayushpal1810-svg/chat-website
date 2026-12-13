'use client';

import { Fragment, useLayoutEffect, useRef } from 'react';
import { colorFor, dayKey, formatDay, formatTime } from '@/lib/chat';

const CLUSTER_GAP_MS = 5 * 60 * 1000;

export default function MessageList({
  messages,
  myId,
  isGroup,
  hasMore,
  loadingOlder,
  olderError,
  onLoadOlder,
}) {
  const listRef = useRef(null);
  const prevRef = useRef({ length: 0, firstId: null, scrollHeight: 0 });

  // Scroll rules: stay put when older messages are prepended, follow new messages only if
  // you were already near the bottom (or sent them), and start at the bottom on first load.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const prev = prevRef.current;
    const firstId = messages[0]?.id;

    if (prev.firstId && firstId !== prev.firstId && messages.length > prev.length) {
      el.scrollTop += el.scrollHeight - prev.scrollHeight;
    } else if (messages.length !== prev.length) {
      const last = messages[messages.length - 1];
      const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200;
      if (prev.length === 0 || nearBottom || last?.sender.id === myId) {
        el.scrollTop = el.scrollHeight;
      }
    }
    prevRef.current = { length: messages.length, firstId, scrollHeight: el.scrollHeight };
  }, [messages, myId]);

  return (
    <div className="messages" ref={listRef}>
      {hasMore && (
        <button className="btn btn-ghost btn-sm load-older" onClick={onLoadOlder} disabled={loadingOlder}>
          {loadingOlder ? 'Loading…' : 'Load earlier messages'}
        </button>
      )}
      {olderError && <p className="form-error load-older">{olderError}</p>}

      {messages.length === 0 && (
        <div className="messages-state">
          <p>No messages yet. Say hello.</p>
        </div>
      )}

      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
        const mine = m.sender.id === myId;
        const startsCluster =
          newDay ||
          prev.sender.id !== m.sender.id ||
          new Date(m.createdAt) - new Date(prev.createdAt) > CLUSTER_GAP_MS;

        return (
          <Fragment key={m.id}>
            {newDay && (
              <div className="day-divider">
                <span>{formatDay(m.createdAt)}</span>
              </div>
            )}
            <div className={`msg-row${mine ? ' me' : ''}${startsCluster ? ' cluster-start' : ''}`}>
              <div className="bubble">
                {!mine && isGroup && startsCluster && (
                  <span className="msg-author" style={{ color: colorFor(m.sender.username) }}>
                    {m.sender.username}
                  </span>
                )}
                {m.content}
                <time className="msg-time" dateTime={m.createdAt}>
                  {formatTime(m.createdAt)}
                </time>
              </div>
            </div>
          </Fragment>
        );
      })}
    </div>
  );
}
