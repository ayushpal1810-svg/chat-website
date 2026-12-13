const COLORS = ['#2540ff', '#0e8f8a', '#c2410c', '#7c3aed', '#be185d', '#15803d', '#a16207', '#0369a1'];

export function colorFor(name = '') {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

export function getOtherMember(conversation, myId) {
  return conversation.members.find((m) => m.user.id !== myId)?.user || null;
}

export function getTitle(conversation, myId) {
  if (conversation.type === 'group') return conversation.name || 'Group';
  return getOtherMember(conversation, myId)?.username || 'Unknown user';
}

export function previewText(conversation, myId) {
  const last = conversation.lastMessage;
  if (!last) return 'No messages yet';
  if (last.sender.id === myId) return `You: ${last.content}`;
  if (conversation.type === 'group') return `${last.sender.username}: ${last.content}`;
  return last.content;
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (iso) => Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86400000);

export const dayKey = (iso) => startOfDay(new Date(iso));

export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatDay(iso) {
  const diff = daysAgo(iso);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  const d = new Date(iso);
  return d.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatListTime(iso) {
  const diff = daysAgo(iso);
  if (diff === 0) return formatTime(iso);
  if (diff === 1) return 'Yesterday';
  return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

// Merge two lists of messages by id. ObjectIds sort by creation time, so sorting ids sorts messages.
export function mergeMessages(a, b) {
  const map = new Map();
  [...a, ...b].forEach((m) => map.set(m.id, m));
  return [...map.values()].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}
