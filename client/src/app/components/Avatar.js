import { colorFor } from '@/lib/chat';

// `online` is undefined for groups (no dot), true/false for people.
export default function Avatar({ name = '?', size = 40, online, group = false }) {
  return (
    <span
      className="avatar"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: group ? '#0d2b2e' : colorFor(name),
      }}
    >
      {group ? '#' : name.charAt(0).toUpperCase()}
      {online !== undefined && (
        <span className={`presence-dot${online ? ' on' : ''}`} title={online ? 'Online' : 'Offline'} />
      )}
    </span>
  );
}
