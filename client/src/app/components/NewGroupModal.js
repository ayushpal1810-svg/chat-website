'use client';

import { useState } from 'react';
import { useChat } from '@/context/ChatContext';
import Modal from './Modal';
import UserPicker from './UserPicker';

export default function NewGroupModal({ onClose }) {
  const { createGroup } = useChat();
  const [name, setName] = useState('');
  const [members, setMembers] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Give the group a name.');
    if (members.length === 0) return setError('Add at least one other person.');

    setBusy(true);
    try {
      await createGroup(
        name.trim(),
        members.map((m) => m.id)
      );
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="New group"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="new-group-form" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating…' : 'Create group'}
          </button>
        </>
      }
    >
      <form id="new-group-form" onSubmit={submit}>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <label className="field">
          <span>Group name</span>
          <input
            type="text"
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        <p className="section-title">Members</p>
        <UserPicker selected={members} onChange={setMembers} />
      </form>
    </Modal>
  );
}
