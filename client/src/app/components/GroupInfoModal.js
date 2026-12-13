'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';
import Avatar from './Avatar';
import Modal from './Modal';
import UserPicker from './UserPicker';

export default function GroupInfoModal({ conversation, onClose }) {
  const { user } = useAuth();
  const { upsertConversation, removeConversation, onlineIds } = useChat();
  const router = useRouter();

  const me = conversation.members.find((m) => m.user.id === user.id);
  const isAdmin = me?.role === 'admin';

  const [toAdd, setToAdd] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function addSelected() {
    setError('');
    setBusy(true);
    try {
      const { conversation: updated } = await api.addMembers(
        conversation.id,
        toAdd.map((u) => u.id)
      );
      upsertConversation(updated);
      setToAdd([]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(memberId) {
    setError('');
    setBusy(true);
    try {
      const { conversation: updated } = await api.removeMember(conversation.id, memberId);
      upsertConversation(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function leave() {
    if (!window.confirm('Leave this group? You will stop receiving its messages.')) return;
    setError('');
    setBusy(true);
    try {
      await api.removeMember(conversation.id, user.id);
      removeConversation(conversation.id);
      onClose();
      router.replace('/chat');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title={conversation.name || 'Group'}
      onClose={onClose}
      footer={
        <button className="btn btn-danger" onClick={leave} disabled={busy}>
          Leave group
        </button>
      }
    >
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <p className="section-title">{conversation.members.length} members</p>
      {conversation.members.map((m) => (
        <div key={m.user.id} className="member-row">
          <Avatar name={m.user.username} size={34} online={onlineIds.has(m.user.id)} />
          <div className="grow">
            {m.user.username}
            {m.user.id === user.id && ' (you)'}
            {m.role === 'admin' && <span className="role"> · Admin</span>}
          </div>
          {isAdmin && m.user.id !== user.id && (
            <button className="btn btn-ghost btn-sm" onClick={() => removeMember(m.user.id)} disabled={busy}>
              Remove
            </button>
          )}
        </div>
      ))}

      {isAdmin && (
        <>
          <p className="section-title">Add people</p>
          <UserPicker
            selected={toAdd}
            onChange={setToAdd}
            excludeIds={conversation.members.map((m) => m.user.id)}
          />
          <button
            className="btn btn-primary btn-sm add-btn"
            onClick={addSelected}
            disabled={busy || toAdd.length === 0}
          >
            Add {toAdd.length > 0 ? toAdd.length : ''} {toAdd.length === 1 ? 'person' : 'people'}
          </button>
        </>
      )}
    </Modal>
  );
}
