'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Spinner from '@/app/components/Spinner';

// The home route only decides where to send you.
export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) router.replace(user ? '/chat' : '/login');
  }, [loading, user, router]);

  return <Spinner />;
}
