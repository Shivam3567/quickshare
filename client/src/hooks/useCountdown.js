import { useEffect, useState } from 'react';
import { formatDuration } from '../lib/format';

export function useCountdown(expiresAt) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAt) return undefined;

    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  if (!expiresAt) {
    return { label: '', expired: false, remaining: 0 };
  }

  const remaining = Math.max(0, new Date(expiresAt).getTime() - now);

  return {
    label: formatDuration(remaining),
    remaining,
    expired: remaining <= 0,
  };
}
