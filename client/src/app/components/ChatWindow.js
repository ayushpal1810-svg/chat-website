'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';
import { getOtherMember, getTitle, mergeMessages } from '@/lib/chat';
import Avatar from './Avatar';
import GroupInfoModal from './GroupInfoModal';
import MessageInput from './MessageInput';
import MessageList from './MessageList';

export default function ChatWindow({ conversationId }) {
  const { user } = useAuth();
  const { socket, conversations, loadingConvs, onlineIds, typingMap, reconnectCount } = useChat();
  const conversation = conversations.find((c) => c.id === conversationId);

  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState('');
  const [showInfo, setShowInfo] = useState(false);

  // Load the newest page of history.
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    api
      .getMessages(conversationId)
      .then(({ messages, hasMore }) => {
        if (cancelled) return;
        setMessages(messages);
        setHasMore(hasMore);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message);
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [conversationId, attempt]);

  // After the socket reconnects, fetch what we missed and merge it in.
  useEffect(() => {
    if (!reconnectCount) return undefined;
    let cancelled = false;
    api
      .getMessages(conversationId)
      .then(({ messages: latest }) => {
        if (!cancelled) setMessages((prev) => mergeMessages(prev, latest));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reconnectCount, conversationId]);

  const addMessage = useCallback((message) => {
    setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
  }, []);

  // Live messages for this conversation.
  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (message) => {
      if (message.conversation === conversationId) addMessage(message);
    };
    socket.on('message:new', onNew);
    return () => socket.off('message:new', onNew);
  }, [socket, conversationId, addMessage]);

  async function loadOlder() {
    if (loadingOlder || messages.length === 0) return;
    setLoadingOlder(true);
    setOlderError('');
    try {
      const { messages: older, hasMore } = await api.getMessages(conversationId, messages[0].id);
      setMessages((prev) => mergeMessages(older, prev));
      setHasMore(hasMore);
    } catch (err) {
      setOlderError(err.message);
    } finally {
      setLoadingOlder(false);
    }
  }

  // Send over the socket (the server saves, then broadcasts). Fall back to HTTP if offline.
  const handleSend = useCallback(
    async (content) => {
      if (socket?.connected) {
        const response = await new Promise((resolve) => {
          socket
            .timeout(8000)
            .emit('message:send', { conversationId, content }, (err, res) =>
              resolve(err ? { ok: false, error: 'The server took too long to respond. Try again.' } : res)
            );
        });
        if (!response.ok) throw new Error(response.error);
        addMessage(response.message);
      } else {
        const { message } = await api.sendMessage(conversationId, content);
        addMessage(message);
      }
    },
    [socket, conversationId, addMessage]
  );

  const handleTyping = useCallback(
    (isTyping) => socket?.emit('typing', { conversationId, isTyping }),
    [socket, conversationId]
  );

  if (!loadingConvs && !conversation) {
    return (
      <div className="empty-state">
        <h2>Conversation not found</h2>
        <p>It may have been deleted, or you are not a member of it.</p>
        <Link href="/chat" className="btn btn-primary">
          Back to chats
        </Link>
      </div>
    );
  }
  if (!conversation) {
    return (
      <div className="empty-state">
        <div className="spinner" />
      </div>
    );
  }

  const title = getTitle(conversation, user.id);
  const isGroup = conversation.type === 'group';
  const other = isGroup ? null : getOtherMember(conversation, user.id);
  const otherOnline = other ? onlineIds.has(other.id) : false;

  const typingNames = Object.entries(typingMap[conversationId] || {})
    .filter(([id]) => id !== user.id)
    .map(([, name]) => name);
  let typingText = '';
  if (typingNames.length === 1) typingText = `${typingNames[0]} is typing…`;
  else if (typingNames.length === 2) typingText = `${typingNames[0]} and ${typingNames[1]} are typing…`;
  else if (typingNames.length > 2) typingText = 'Several people are typing…';

  const subtitle = typingText || (isGroup ? `${conversation.members.length} members` : otherOnline ? 'Online' : 'Offline');

  return (
    <div className="chat">
      <header className="chat-header">
        <Link href="/chat" className="back-link" aria-label="Back to chats">
          ←
        </Link>
        <Avatar name={title} group={isGroup} online={isGroup ? undefined : otherOnline} />
        <div className="chat-header-info">
          <h1 className="chat-title">{title}</h1>
          <p className={`chat-sub${typingText ? ' typing' : ''}`}>{subtitle}</p>
        </div>
        {isGroup && (
          <button className="btn btn-ghost btn-sm" onClick={() => setShowInfo(true)}>
            Members
          </button>
        )}
      </header>

      {status === 'loading' && (
        <div className="messages-state">
          <p>Loading messages…</p>
        </div>
      )}

      {status === 'error' && (
        <div className="messages-state">
          <p>{error}</p>
          <button className="btn btn-ghost btn-sm" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && (
        <MessageList
          messages={messages}
          myId={user.id}
          isGroup={isGroup}
          hasMore={hasMore}
          loadingOlder={loadingOlder}
          olderError={olderError}
          onLoadOlder={loadOlder}
        />
      )}

      <MessageInput onSend={handleSend} onTyping={handleTyping} disabled={status !== 'ready'} />

      {showInfo && isGroup && (
        <GroupInfoModal conversation={conversation} onClose={() => setShowInfo(false)} />
      )}
    </div>
  );
}
