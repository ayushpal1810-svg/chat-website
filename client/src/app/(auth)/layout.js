'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Spinner from '@/app/components/Spinner';

export default function AuthLayout({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Already signed in? Skip the login and register screens.
  useEffect(() => {
    if (!loading && user) router.replace('/chat');
  }, [loading, user, router]);

  if (loading || user) return <Spinner />;

  return (
    <div className="auth-wrap">
      <aside className="auth-brand">
        <div>
          <p className="auth-brand-name">Chatterbox</p>
          <p className="auth-brand-text">
            Private chats and group rooms that update the moment someone writes.
          </p>
        </div>
        <div className="bubbles" aria-hidden="true">
          <span className="b b1">Are you coming tonight?</span>
          <span className="b b2 me">Leaving now</span>
          <span className="b b3">Save me a seat</span>
        </div>
      </aside>
      <main className="auth-panel">{children}</main>
    </div>
  );
}
