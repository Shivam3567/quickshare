const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { UPLOAD_DIR, SESSION_TTL_MS } = require('./config');

/** In-memory session registry. Files themselves live on disk in /uploads. */
const sessions = new Map();

function newId() {
  return crypto.randomBytes(9).toString('base64url');
}

function sessionDir(id) {
  return path.join(UPLOAD_DIR, id);
}

function createSession({ id = newId(), type, files = [] }) {
  const now = Date.now();
  const session = {
    id,
    type,
    files,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  sessions.set(id, session);
  return session;
}

function getSession(id) {
  const session = sessions.get(id);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) return null;
  return session;
}

function filesFromMulter(files) {
  return files.map((file) => ({
    id: crypto.randomUUID(),
    name: file.originalname,
    size: file.size,
    mime: file.mimetype,
    storedName: file.filename,
  }));
}

function addFiles(session, multerFiles) {
  session.files.push(...filesFromMulter(multerFiles));
  return session;
}

async function removeSession(id) {
  const session = sessions.get(id);
  if (!session) return false;
  sessions.delete(id);
  await fs.promises.rm(sessionDir(id), { recursive: true, force: true }).catch(() => {});
  return true;
}

/** Delete every expired session and return the ones that were removed. */
async function expireSessions() {
  const now = Date.now();
  const expired = [...sessions.values()].filter((session) => session.expiresAt <= now);

  for (const session of expired) {
    sessions.delete(session.id);
    await fs.promises.rm(sessionDir(session.id), { recursive: true, force: true }).catch(() => {});
  }

  return expired;
}

/** Wipe disk storage on startup: in-memory sessions never survive a restart. */
async function resetStorage() {
  await fs.promises.rm(UPLOAD_DIR, { recursive: true, force: true });
  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
}

module.exports = {
  newId,
  sessionDir,
  createSession,
  getSession,
  addFiles,
  filesFromMulter,
  removeSession,
  expireSessions,
  resetStorage,
  count: () => sessions.size,
};
