const path = require('path');

const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(__dirname, '..', 'uploads');

const SESSION_TTL_MINUTES = Math.max(0.05, Number(process.env.SESSION_TTL_MINUTES) || 30);
const MAX_FILE_MB = Math.max(1, Number(process.env.MAX_FILE_MB) || 200);

// Comma-separated list of browser origins allowed to call the API and socket.
// "*" allows any origin (fine for a local prototype, but set your Vercel URL
// in production). Simple wildcards such as "https://*.vercel.app" also work.
const CORS_ORIGIN = (process.env.CORS_ORIGIN || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

module.exports = {
  PORT: Number(process.env.PORT) || 3001,
  HOST: process.env.HOST || '0.0.0.0',
  UPLOAD_DIR,
  SESSION_TTL_MS: SESSION_TTL_MINUTES * 60 * 1000,
  SESSION_TTL_MINUTES,
  MAX_FILE_MB,
  MAX_FILE_BYTES: MAX_FILE_MB * 1024 * 1024,
  MAX_FILES: 20,
  CORS_ORIGIN,
};
