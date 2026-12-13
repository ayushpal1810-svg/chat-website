const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      credentials: 'include', // send the httpOnly auth cookie
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.message || 'Something went wrong. Try again.', res.status);
  return data;
}

export const api = {
  // auth
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),

  // users
  searchUsers: (q = '') => request(`/users?q=${encodeURIComponent(q)}`),

  // conversations
  listConversations: () => request('/conversations'),
  createDirect: (userId) =>
    request('/conversations', { method: 'POST', body: { type: 'direct', userId } }),
  createGroup: (name, memberIds) =>
    request('/conversations', { method: 'POST', body: { type: 'group', name, memberIds } }),
  addMembers: (id, userIds) =>
    request(`/conversations/${id}/members`, { method: 'POST', body: { userIds } }),
  removeMember: (id, userId) =>
    request(`/conversations/${id}/members/${userId}`, { method: 'DELETE' }),

  // messages
  getMessages: (id, before) =>
    request(`/conversations/${id}/messages${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  sendMessage: (id, content) =>
    request(`/conversations/${id}/messages`, { method: 'POST', body: { content } }),
};
