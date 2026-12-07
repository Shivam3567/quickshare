const os = require('os');

function isLoopback(hostname) {
  if (!hostname) return true;
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '0.0.0.0';
}

function scoreAddress(ip) {
  if (/^192\.168\./.test(ip)) return 3;
  if (/^10\./.test(ip)) return 2;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
  return 1;
}

/** Best-effort private IPv4 address of this machine. */
function lanAddress() {
  const candidates = [];

  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses || []) {
      if (address.family !== 'IPv4' || address.internal) continue;
      if (address.address.startsWith('169.254.')) continue;
      candidates.push({ address: address.address, score: scoreAddress(address.address) });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0] ? candidates[0].address : '127.0.0.1';
}

/**
 * Build the browser-facing origin for share links.
 *
 * The client sends its own origin (X-Client-Origin), which keeps links correct
 * when the frontend is served by Vite on a different port during development.
 * Loopback hostnames are swapped for the machine's LAN IP so phones can connect.
 */
function baseUrlFor(req) {
  if (process.env.PUBLIC_URL) {
    return process.env.PUBLIC_URL.replace(/\/+$/, '');
  }

  let protocol = req.protocol;
  let hostname = req.hostname;
  let port = req.socket.localPort ? String(req.socket.localPort) : '';

  const rawOrigin = req.get('x-client-origin') || req.get('origin');
  if (rawOrigin) {
    try {
      const parsed = new URL(rawOrigin);
      protocol = parsed.protocol;
      hostname = parsed.hostname;
      port = parsed.port;
    } catch {
      // Ignore malformed origins and use the request headers instead.
    }
  }

  if (isLoopback(hostname)) {
    hostname = lanAddress();
  }

  const defaultPort = protocol === 'https:' ? '443' : '80';
  const portPart = port && port !== defaultPort ? `:${port}` : '';
  return `${protocol}//${hostname}${portPart}`;
}

module.exports = { baseUrlFor, lanAddress, isLoopback };
