import { io } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';

// withCredentials sends the auth cookie with the handshake so the server can identify the user.
export function createSocket() {
  return io(SOCKET_URL, { withCredentials: true, autoConnect: false });
}
