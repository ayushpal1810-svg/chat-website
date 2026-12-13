import Link from 'next/link';
import Avatar from './Avatar';
import { formatListTime, getTitle, previewText } from '@/lib/chat';

export default function ConversationItem({ conversation, myId, active, online, unread }) {
  const title = getTitle(conversation, myId);
  const isGroup = conversation.type === 'group';

  return (
    <Link
      href={`/chat/${conversation.id}`}
      className={`conv-item${active ? ' active' : ''}`}
      aria-current={active ? 'page' : undefined}
    >
      <Avatar name={title} group={isGroup} online={isGroup ? undefined : online} />
      <div className="conv-body">
        <div className="conv-top">
          <span className="conv-title">{title}</span>
          {conversation.lastMessage && (
            <span className="conv-time">{formatListTime(conversation.lastMessage.createdAt)}</span>
          )}
        </div>
        <div className="conv-bottom">
          <span className="conv-preview">{previewText(conversation, myId)}</span>
          {unread > 0 && (
            <span className="badge" aria-label={`${unread} unread`}>
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
