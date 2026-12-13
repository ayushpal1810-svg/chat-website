'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { ChatProvider } from '@/context/ChatContext';
import Navbar from '@/app/components/Navbar';
import Sidebar from '@/app/components/Sidebar';
import Spinner from '@/app/components/Spinner';

export default function MainLayout({ children }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Protect every page in this route group.
  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading || !user) return <Spinner />;

  // On phones only one pane shows at a time: the list at /chat, the conversation at /chat/<id>.
  const view = pathname.startsWith('/chat/') ? 'chat' : 'list';

  return (
    <ChatProvider>
      <div className="app-shell">
        <Navbar />
        <div className="main" data-view={view}>
          <Sidebar />
          <section className="chat-pane">{children}</section>
        </div>
      </div>
    </ChatProvider>
  );
}
