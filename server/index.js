const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const QRCode = require('qrcode');
const { ZipArchive } = require('archiver');
const { Server } = require('socket.io');

const config = require('./config');
const store = require('./store');
const { baseUrlFor, lanAddress } = require('./network');

const app = express();
const server = http.createServer(app);

function originAllowed(origin, patterns) {
  if (!origin) return true;

  return patterns.some((pattern) => {
    if (pattern === '*') return true;
    if (pattern.includes('*')) {
      const escaped = pattern
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`).test(origin);
    }
    return pattern === origin;
  });
}

function corsOrigin(origin, callback) {
  callback(null, originAllowed(origin, config.CORS_ORIGIN));
}

const corsOptions = {
  origin: corsOrigin,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-Client-Origin'],
  exposedHeaders: ['Content-Disposition', 'Content-Length'],
  maxAge: 86_400,
};

app.use(cors(corsOptions));

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
  },
});

app.set('trust proxy', true);
app.use(express.json({ limit: '1mb' }));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const QR_OPTIONS = {
  errorCorrectionLevel: 'M',
  margin: 1,
  width: 480,
  color: { dark: '#151a33', light: '#ffffff' },
};

function serialize(session, baseUrl) {
  const sharePath = session.type === 'send' ? `/s/${session.id}` : `/u/${session.id}`;
  const files = session.files.map(({ id, name, size, mime }) => ({ id, name, size, mime }));

  return {
    id: session.id,
    type: session.type,
    files,
    totalSize: files.reduce((sum, file) => sum + file.size, 0),
    createdAt: new Date(session.createdAt).toISOString(),
    expiresAt: new Date(session.expiresAt).toISOString(),
    shareUrl: `${baseUrl}${sharePath}`,
    ownerUrl: session.type === 'receive' ? `${baseUrl}/r/${session.id}` : null,
    limits: {
      maxFiles: config.MAX_FILES,
      maxFileBytes: config.MAX_FILE_BYTES,
    },
  };
}

async function withQr(payload) {
  payload.qr = await QRCode.toDataURL(payload.shareUrl, QR_OPTIONS);
  return payload;
}

function storedFilename(originalName) {
  const extension = path.extname(originalName || '')
    .slice(0, 16)
    .replace(/[^a-zA-Z0-9.]/g, '');
  return `${crypto.randomUUID()}${extension}`;
}

function room(sessionId) {
  return `session:${sessionId}`;
}

// ---------------------------------------------------------------------------
// Session middleware
// ---------------------------------------------------------------------------

function requireSession(req, res, next) {
  const session = store.getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'This link has expired or does not exist.' });
  }
  req.transfer = session;
  next();
}

function requireType(type) {
  return (req, res, next) => {
    if (req.transfer.type !== type) {
      return res.status(400).json({ error: 'This link cannot be used for that action.' });
    }
    next();
  };
}

// ---------------------------------------------------------------------------
// Uploads (multer writes straight into the temporary session folder)
// ---------------------------------------------------------------------------

const uploadLimits = {
  files: config.MAX_FILES,
  fileSize: config.MAX_FILE_BYTES,
};

const sendUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, store.sessionDir(req.newSessionId)),
    filename: (req, file, cb) => cb(null, storedFilename(file.originalname)),
  }),
  limits: uploadLimits,
});

const guestUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const directory = store.sessionDir(req.transfer.id);
      try {
        fs.mkdirSync(directory, { recursive: true });
        cb(null, directory);
      } catch (error) {
        cb(error);
      }
    },
    filename: (req, file, cb) => cb(null, storedFilename(file.originalname)),
  }),
  limits: uploadLimits,
});

/** Runs a multer middleware and cleans up partial writes if it fails. */
function runUpload(upload, { cleanupSessionField } = {}) {
  return (req, res, next) => {
    upload(req, res, (error) => {
      if (!error) return next();

      const cleanups = [];

      if (cleanupSessionField && req[cleanupSessionField]) {
        cleanups.push(
          fs.promises.rm(store.sessionDir(req[cleanupSessionField]), {
            recursive: true,
            force: true,
          }),
        );
      }

      for (const file of req.files || []) {
        cleanups.push(fs.promises.rm(file.path, { force: true }));
      }

      Promise.allSettled(cleanups).finally(() => next(error));
    });
  };
}

async function prepareSendSession(req, res, next) {
  try {
    let id = store.newId();
    while (store.getSession(id)) id = store.newId();

    req.newSessionId = id;
    await fs.promises.mkdir(store.sessionDir(id), { recursive: true });
    next();
  } catch (error) {
    next(error);
  }
}

// ---------------------------------------------------------------------------
// API: limits + create sessions
// ---------------------------------------------------------------------------

app.get('/api/health', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, uptime: process.uptime() });
});

app.get('/api/config', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    maxFiles: config.MAX_FILES,
    maxFileBytes: config.MAX_FILE_BYTES,
  });
});

app.post(
  '/api/sessions/send',
  prepareSendSession,
  runUpload(sendUpload.array('files', config.MAX_FILES), {
    cleanupSessionField: 'newSessionId',
  }),
  async (req, res, next) => {
    try {
      if (!req.files || req.files.length === 0) {
        await fs.promises.rm(store.sessionDir(req.newSessionId), {
          recursive: true,
          force: true,
        });
        return res.status(400).json({ error: 'Please choose at least one file to send.' });
      }

      const session = store.createSession({
        id: req.newSessionId,
        type: 'send',
        files: store.filesFromMulter(req.files),
      });

      res.status(201).json(await withQr(serialize(session, baseUrlFor(req))));
    } catch (error) {
      next(error);
    }
  },
);

app.post('/api/sessions/receive', async (req, res, next) => {
  try {
    const session = store.createSession({ type: 'receive' });
    await fs.promises.mkdir(store.sessionDir(session.id), { recursive: true });

    res.status(201).json(await withQr(serialize(session, baseUrlFor(req))));
  } catch (error) {
    next(error);
  }
});

// ---------------------------------------------------------------------------
// API: read a session
// ---------------------------------------------------------------------------

app.get('/api/sessions/:id', async (req, res, next) => {
  try {
    const session = store.getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'This link has expired or does not exist.' });
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json(await withQr(serialize(session, baseUrlFor(req))));
  } catch (error) {
    next(error);
  }
});

// ---------------------------------------------------------------------------
// API: guest uploads into a receiving session
// ---------------------------------------------------------------------------

app.post(
  '/api/sessions/:id/files',
  requireSession,
  requireType('receive'),
  runUpload(guestUpload.array('files', config.MAX_FILES)),
  async (req, res, next) => {
    try {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'Please choose at least one file to send.' });
      }

      if (req.transfer.expiresAt <= Date.now()) {
        await Promise.allSettled(req.files.map((file) => fs.promises.rm(file.path, { force: true })));
        return res.status(410).json({ error: 'This receiving session has expired.' });
      }

      store.addFiles(req.transfer, req.files);
      const payload = serialize(req.transfer, baseUrlFor(req));

      io.to(room(payload.id)).emit('session:files', {
        id: payload.id,
        files: payload.files,
        totalSize: payload.totalSize,
        expiresAt: payload.expiresAt,
      });

      res.status(201).json(payload);
    } catch (error) {
      next(error);
    }
  },
);

// ---------------------------------------------------------------------------
// API: downloads
// ---------------------------------------------------------------------------

app.get('/api/sessions/:id/files/:fileId', (req, res) => {
  const session = store.getSession(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'This link has expired or does not exist.' });
  }

  const file = session.files.find((entry) => entry.id === req.params.fileId);
  if (!file) {
    return res.status(404).json({ error: 'That file is no longer available.' });
  }

  const filePath = path.join(store.sessionDir(session.id), file.storedName);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'That file is no longer available.' });
  }

  res.setHeader('Cache-Control', 'private, no-store');
  res.download(filePath, file.name, (error) => {
    if (error && !res.headersSent) {
      res.status(500).json({ error: 'The download could not be started.' });
    }
  });
});

app.get('/api/sessions/:id/archive', (req, res, next) => {
  try {
    const session = store.getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'This link has expired or does not exist.' });
    }
    if (session.files.length === 0) {
      return res.status(400).json({ error: 'There are no files to download yet.' });
    }

    const usedNames = new Set();
    const archiveName = `QuickShare-${session.id}.zip`;

    res.setHeader('Cache-Control', 'private, no-store');
    res.attachment(archiveName);

    const archive = new ZipArchive({ zlib: { level: 6 } });

    archive.on('warning', (error) => {
      if (error.code !== 'ENOENT') console.warn('Zip warning:', error.message);
    });
    archive.on('error', (error) => {
      console.error('Zip error:', error);
      if (!res.headersSent) res.status(500).json({ error: 'Could not create the archive.' });
      else res.destroy();
    });

    archive.pipe(res);

    for (const file of session.files) {
      const filePath = path.join(store.sessionDir(session.id), file.storedName);
      if (!fs.existsSync(filePath)) continue;

      const parsed = path.parse(String(file.name || 'file').replace(/[\\/]/g, '_'));
      let archiveEntry = `${parsed.name}${parsed.ext}` || 'file';
      let counter = 2;
      while (usedNames.has(archiveEntry)) {
        archiveEntry = `${parsed.name} (${counter})${parsed.ext}`;
        counter += 1;
      }
      usedNames.add(archiveEntry);

      archive.file(filePath, { name: archiveEntry });
    }

    archive.finalize();
  } catch (error) {
    next(error);
  }
});

// ---------------------------------------------------------------------------
// Socket.IO: one room per transfer session
// ---------------------------------------------------------------------------

io.on('connection', (socket) => {
  socket.on('session:subscribe', (sessionId, acknowledge) => {
    if (typeof sessionId !== 'string' || sessionId.length > 64) return;
    socket.join(room(sessionId));
    if (typeof acknowledge === 'function') acknowledge({ ok: true });
  });

  socket.on('session:unsubscribe', (sessionId) => {
    if (typeof sessionId === 'string') socket.leave(room(sessionId));
  });
});

// Expired sessions are removed from memory and disk, and open pages are told.
const sweepTimer = setInterval(async () => {
  try {
    const expired = await store.expireSessions();
    for (const session of expired) {
      io.to(room(session.id)).emit('session:expired', { id: session.id });
    }
  } catch (error) {
    console.error('Session cleanup failed:', error);
  }
}, 10_000);

// ---------------------------------------------------------------------------
// Static frontend (production build) + API fallbacks
// ---------------------------------------------------------------------------

const clientDist = path.join(__dirname, '..', 'client', 'dist');
const hasFrontendBuild = fs.existsSync(path.join(clientDist, 'index.html'));

if (hasFrontendBuild) {
  app.use(express.static(clientDist, { index: false }));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    if (req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

if (!hasFrontendBuild) {
  app.get('/', (req, res) => {
    res.status(200).send(
      'QuickShare API is running. Start the React app with "npm run dev" or build it with "npm run build".',
    );
  });
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        error: `Each file must be ${config.MAX_FILE_MB} MB or smaller.`,
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        error: `You can transfer up to ${config.MAX_FILES} files at a time.`,
      });
    }
    return res.status(400).json({ error: 'The upload could not be processed.' });
  }

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  console.error(error);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

async function start() {
  await store.resetStorage();

  server.listen(config.PORT, config.HOST, () => {
    const lan = lanAddress();
    console.log('');
    console.log('  QuickShare is running');
    console.log(`  Local:   http://localhost:${config.PORT}`);

    if (lan !== '127.0.0.1') {
      console.log(`  Network: http://${lan}:${config.PORT}`);
    }

    if (!hasFrontendBuild) {
      console.log('');
      console.log('  Frontend dev server: http://localhost:5173');
      console.log('  (Shared links automatically use your LAN IP so phones can join.)');
    }

    console.log('');
    console.log(`  Sessions expire after ${config.SESSION_TTL_MINUTES} minute(s).`);
    console.log('');
  });
}

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${config.PORT} is already in use. Set PORT in .env to another port.`);
  } else {
    console.error('Server error:', error);
  }
  process.exit(1);
});

start().catch((error) => {
  console.error('Failed to start QuickShare:', error);
  process.exit(1);
});

function shutdown() {
  clearInterval(sweepTimer);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
