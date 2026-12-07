import { useEffect, useRef } from 'react';
import { getSocket } from '../lib/socket';

/**
 * Subscribes to real-time updates for one transfer session.
 * Handlers can change between renders without re-subscribing.
 */
export function useSessionSocket(sessionId, { onFiles, onExpired } = {}) {
  const handlers = useRef({ onFiles, onExpired });
  handlers.current = { onFiles, onExpired };

  useEffect(() => {
    if (!sessionId) return undefined;

    const socket = getSocket();

    const handleFiles = (payload) => {
      if (payload?.id === sessionId) handlers.current.onFiles?.(payload);
    };

    const handleExpired = (payload) => {
      if (payload?.id === sessionId) handlers.current.onExpired?.(payload);
    };

    socket.on('session:files', handleFiles);
    socket.on('session:expired', handleExpired);
    socket.emit('session:subscribe', sessionId);

    return () => {
      socket.emit('session:unsubscribe', sessionId);
      socket.off('session:files', handleFiles);
      socket.off('session:expired', handleExpired);
    };
  }, [sessionId]);
}
