'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { createSocket } from '@/lib/socket';
import { useAuth } from '@/context/AuthContext';

const ChatContext = createContext(null);

const byRecent = (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt);

export function ChatProvider({ children }) {
  const { user, checkSession } = useAuth();
  const userId = user?.id;
  const router = useRouter();
  const pathname = usePathname();
  const activeId = pathname.startsWith('/chat/') ? pathname.split('/')[2] : null;

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [reconnectCount, setReconnectCount] = useState(0);
  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [convError, setConvError] = useState('');
  const [onlineIds, setOnlineIds] = useState(() => new Set());
  const [typingMap, setTypingMap] = useState({}); // conversationId -> { userId: username }
  const [unread, setUnread] = useState({}); // conversationId -> count

  // Refs let long-lived socket handlers read the latest values without re-subscribing.
  const activeIdRef = useRef(activeId);
  const conversationsRef = useRef(conversations);
  const typingTimers = useRef({});

  useEffect(() => {
    activeIdRef.current = activeId;
    if (activeId) {
      setUnread((prev) => {
        if (!prev[activeId]) return prev;
        const { [activeId]: _cleared, ...rest } = prev;
        return rest;
      });
    }
  }, [activeId]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const loadConversations = useCallback(async () => {
    try {
      const { conversations } = await api.listConversations();
      setConversations([...conversations].sort(byRecent));
      setConvError('');
    } catch (err) {
      setConvError(err.message);
    } finally {
      setLoadingConvs(false);
    }
  }, []);

  useEffect(() => {
    if (userId) loadConversations();
  }, [userId, loadConversations]);

  const upsertConversation = useCallback((conversation) => {
    setConversations((prev) =>
      [conversation, ...prev.filter((c) => c.id !== conversation.id)].sort(byRecent)
    );
  }, []);

  const removeConversation = useCallback((id) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearTyping = useCallback((conversationId, typingUserId) => {
    const key = `${conversationId}:${typingUserId}`;
    clearTimeout(typingTimers.current[key]);
    delete typingTimers.current[key];
    setTypingMap((prev) => {
      if (!prev[conversationId]?.[typingUserId]) return prev;
      const forConversation = { ...prev[conversationId] };
      delete forConversation[typingUserId];
      return { ...prev, [conversationId]: forConversation };
    });
  }, []);

  // One socket for the whole signed-in session.
  useEffect(() => {
    if (!userId) return undefined;

    const s = createSocket();
    let hasConnected = false;
    setSocket(s);

    s.on('connect', () => {
      setConnected(true);
      if (hasConnected) {
        // We were disconnected and came back: catch up on anything we missed.
        setReconnectCount((c) => c + 1);
        loadConversations();
      }
      hasConnected = true;
    });
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', (err) => {
      setConnected(false);
      if (err.message === 'Not authenticated') checkSession();
    });

    s.on('presence:list', (ids) => setOnlineIds(new Set(ids)));
    s.on('presence:update', ({ userId: changedId, online }) => {
      setOnlineIds((prev) => {
        const next = new Set(prev);
        if (online) next.add(changedId);
        else next.delete(changedId);
        return next;
      });
    });

    s.on('message:new', (message) => {
      clearTyping(message.conversation, message.sender.id);

      if (!conversationsRef.current.some((c) => c.id === message.conversation)) {
        loadConversations();
      } else {
        setConversations((prev) =>
          prev
            .map((c) =>
              c.id === message.conversation
                ? { ...c, lastMessage: message, updatedAt: message.createdAt }
                : c
            )
            .sort(byRecent)
        );
      }

      if (message.sender.id !== userId && activeIdRef.current !== message.conversation) {
        setUnread((prev) => ({ ...prev, [message.conversation]: (prev[message.conversation] || 0) + 1 }));
      }
    });

    s.on('conversation:new', upsertConversation);
    s.on('conversation:updated', upsertConversation);
    s.on('conversation:removed', ({ id }) => {
      removeConversation(id);
      if (activeIdRef.current === id) router.replace('/chat');
    });

    s.on('typing', ({ conversationId, userId: typingUserId, username, isTyping }) => {
      if (!isTyping) {
        clearTyping(conversationId, typingUserId);
        return;
      }
      const key = `${conversationId}:${typingUserId}`;
      clearTimeout(typingTimers.current[key]);
      setTypingMap((prev) => ({
        ...prev,
        [conversationId]: { ...(prev[conversationId] || {}), [typingUserId]: username },
      }));
      // Safety net in case the "stopped typing" event is lost.
      typingTimers.current[key] = setTimeout(() => clearTyping(conversationId, typingUserId), 4000);
    });

    s.connect();

    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
      setConnected(false);
      Object.values(typingTimers.current).forEach(clearTimeout);
      typingTimers.current = {};
    };
  }, [userId, loadConversations, upsertConversation, removeConversation, clearTyping, checkSession, router]);

  const openDirectChat = useCallback(
    async (otherUserId) => {
      const { conversation } = await api.createDirect(otherUserId);
      upsertConversation(conversation);
      router.push(`/chat/${conversation.id}`);
    },
    [router, upsertConversation]
  );

  const createGroup = useCallback(
    async (name, memberIds) => {
      const { conversation } = await api.createGroup(name, memberIds);
      upsertConversation(conversation);
      router.push(`/chat/${conversation.id}`);
    },
    [router, upsertConversation]
  );

  const value = useMemo(
    () => ({
      socket,
      connected,
      reconnectCount,
      conversations,
      loadingConvs,
      convError,
      reloadConversations: loadConversations,
      onlineIds,
      typingMap,
      unread,
      activeId,
      upsertConversation,
      removeConversation,
      openDirectChat,
      createGroup,
    }),
    [
      socket,
      connected,
      reconnectCount,
      conversations,
      loadingConvs,
      convError,
      loadConversations,
      onlineIds,
      typingMap,
      unread,
      activeId,
      upsertConversation,
      removeConversation,
      openDirectChat,
      createGroup,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used inside <ChatProvider>');
  return ctx;
}
