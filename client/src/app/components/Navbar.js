'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { connected } = useChat();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <header className="navbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true" />
        Chatterbox
      </div>
      <div className="navbar-right">
        <span className={`conn${connected ? ' on' : ''}`} role="status">
          <span className="conn-label">{connected ? 'Live' : 'Reconnecting…'}</span>
        </span>
        <span className="user-name">{user.username}</span>
        <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
