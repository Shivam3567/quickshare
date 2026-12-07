import { io } from 'socket.io-client';

let socket;

// In a split deployment (Vercel frontend + Node backend), point Socket.IO at
// the backend origin. Falls back to VITE_API_BASE_URL, then to same-origin.
const SOCKET_URL = (
  import.meta.env.VITE_SOCKET_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  ''
).replace(/\/+$/, '');

/** One shared Socket.IO connection for the whole app. */
export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL || undefined, {
      autoConnect: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
    });
  }

  return socket;
}
