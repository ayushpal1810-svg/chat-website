'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';
import { getTitle } from '@/lib/chat';
import Avatar from './Avatar';
import ConversationItem from './ConversationItem';
import NewGroupModal from './NewGroupModal';

export default function Sidebar() {
  const { user } = useAuth();
  const {
    conversations,
    loadingConvs,
    convError,
    reloadConversations,
    onlineIds,
    unread,
    activeId,
    openDirectChat,
  } = useChat();

  const [query, setQuery] = useState('');
  const [people, setPeople] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [actionError, setActionError] = useState('');

  // Debounced user search; `cancelled` stops slow old responses from overwriting newer ones.
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setPeople([]);
      setSearching(false);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const { users } = await api.searchUsers(q);
        if (!cancelled) setPeople(users);
      } catch {
        if (!cancelled) setPeople([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const q = query.trim().toLowerCase();
  const visible = q
    ? conversations.filter((c) => getTitle(c, user.id).toLowerCase().includes(q))
    : conversations;

  async function startChat(person) {
    setActionError('');
    try {
      await openDirectChat(person.id);
      setQuery('');
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-head">
        <input
          className="search"
          type="search"
          placeholder="Search people and chats"
          aria-label="Search people and chats"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="btn btn-accent btn-sm" onClick={() => setShowGroup(true)}>
          New group
        </button>
      </div>

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      <div className="conv-list">
        {loadingConvs && <p className="sidebar-note">Loading chats…</p>}

        {convError && (
          <div className="sidebar-note">
            <p>{convError}</p>
            <button className="btn btn-ghost btn-sm" onClick={reloadConversations}>
              Try again
            </button>
          </div>
        )}

        {!loadingConvs && !convError && conversations.length === 0 && !q && (
          <p className="sidebar-note">No chats yet. Search for someone above to say hello.</p>
        )}

        {visible.map((c) => {
          const other = c.type === 'direct' ? c.members.find((m) => m.user.id !== user.id) : null;
          return (
            <ConversationItem
              key={c.id}
              conversation={c}
              myId={user.id}
              active={c.id === activeId}
              online={other ? onlineIds.has(other.user.id) : undefined}
              unread={unread[c.id] || 0}
            />
          );
        })}

        {q && (
          <>
            <h2 className="list-heading">People</h2>
            {searching && people.length === 0 && <p className="sidebar-note">Searching…</p>}
            {!searching && people.length === 0 && (
              <p className="sidebar-note">No one matches that name.</p>
            )}
            {people.map((person) => (
              <button key={person.id} className="person-row" onClick={() => startChat(person)}>
                <Avatar name={person.username} online={onlineIds.has(person.id)} />
                <span className="conv-title">{person.username}</span>
              </button>
            ))}
          </>
        )}
      </div>

      {showGroup && <NewGroupModal onClose={() => setShowGroup(false)} />}
    </aside>
  );
}
