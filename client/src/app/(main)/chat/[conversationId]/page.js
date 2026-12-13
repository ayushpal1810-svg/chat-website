'use client';

import { useParams } from 'next/navigation';
import ChatWindow from '@/app/components/ChatWindow';

export default function ConversationPage() {
  const { conversationId } = useParams();
  // key forces a fresh ChatWindow (and fresh message state) for every conversation.
  return <ChatWindow key={conversationId} conversationId={conversationId} />;
}
