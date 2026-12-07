# QuickShare

A simple, modern file-transfer prototype. Move files between two devices on the same network with a unique link or QR code — no accounts, no cloud storage, no installs for the receiving device.

**Live app:** [quickshare-nine.vercel.app](https://quickshare-nine.vercel.app)

**Stack:** React + Vite · Node.js + Express · Socket.IO · Multer · QRCode · temporary local disk storage

---

## Features

- **Send files** — choose one or many files, upload them, get a share link + QR code.
- **Receive files** — create a receiving session, share its link/QR code, and watch files arrive in real time over Socket.IO.
- **Multiple files** with names, sizes, and total size.
- **Real transfer progress** for uploads and downloads (ZIP creation shows an indeterminate bar).
- **Download all** as a ZIP or download individual files.
- **Auto-expiring sessions** (30 minutes by default). Links stop working and files are deleted from disk automatically.
- **Copy link** button with a fallback for plain-HTTP LAN pages.
- **Responsive design** with light and dark themes that follow the OS setting.
- LAN-aware links: links and QR codes automatically use this computer's local IP, so phones can join.

---

## Requirements

- Node.js **18 or newer** (tested on Node 24)
- npm 9+
- Both devices on the **same Wi-Fi / local network** for cross-device transfers

---

## Installation

```bash
cd quickshare
npm run install:all
```

This installs the backend dependencies and the React client dependencies.

Optionally create a `.env` file from the example:

```bash
cp .env.example .env        # macOS / Linux
Copy-Item .env.example .env  # Windows PowerShell
```

The defaults work without a `.env` file.

---

## Run it

### Development (hot reload)

```bash
npm run dev
```

- React app: **http://localhost:5173**
- API + Socket.IO: **http://localhost:3001**
- Vite proxies `/api` and `/socket.io` to the backend.
- Shared links use the port of the page you opened (5173 in dev, or 5174 if Vite chooses the next free port). This is handled automatically.

### Production-style local run (single port)

```bash
npm run build
npm start
```

Open **http://localhost:3001**.

Or do both in one command:

```bash
npm run serve
```

> The Express server listens on `0.0.0.0`, so other devices on the network can reach it.
> Windows may show a firewall prompt the first time — allow Node.js on **private networks**.

### Deploy to the internet

You can host the React app on **Vercel** and the Express + Socket.IO server on a
persistent Node host (Railway, Render, or Fly.io). The full walkthrough is in
[`DEPLOYMENT.md`](./DEPLOYMENT.md).

Quick version:

1. Deploy the backend with a persistent volume (for example `/data` on
   Railway/Fly or `/var/data` on Render) and point `UPLOAD_DIR` at it.
2. Deploy the frontend to Vercel with `VITE_API_BASE_URL` and `VITE_SOCKET_URL`
   pointing at the backend URL.
3. Set the backend's `CORS_ORIGIN` to the Vercel URL.

The Express server cannot run as a Vercel Function: uploads and sessions need a
persistent disk and shared memory. The Vercel deployment is frontend-only and
avoids Vercel's 4.5 MB request-body limit.

---

## How to use it

### Send files

1. Open QuickShare and choose **SEND FILES**.
2. Select or drag in one or more files.
3. Click **SEND FILES**. The upload runs with a live progress bar.
4. A unique link and QR code appear. Copy the link or scan the QR from the other device.
5. On the other device, open the link, then click **DOWNLOAD** / **DOWNLOAD ALL**.

### Receive files

1. Choose **RECEIVE FILES**. A unique receiving session is created immediately.
2. The page shows a QR code and an upload link. Scan it or open it on the other device.
3. On the other device, choose files and click **SEND FILES**.
4. Files appear on the original device instantly (Socket.IO) with names and sizes.
5. Download them individually or as one ZIP.

### Quick two-window test on one computer

1. Start the app and open `http://localhost:3001` (or `:5173` in dev).
2. Send a file and copy the generated link.
3. Open that link in an incognito window — it shows the real download page.
4. To test **Receive**, click RECEIVE FILES in the first window, then open the upload link from the QR panel in the second window, pick files, and send. The first window updates without refreshing.

### Testing from a phone

1. Make sure the phone is on the same Wi-Fi network.
2. Keep the app on your computer, click SEND or RECEIVE, and scan the QR code with the phone.
3. If the phone cannot connect, see **Troubleshooting** below.

---

## Configuration

Copy `.env.example` to `.env` and adjust as needed:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Express + Socket.IO port |
| `SESSION_TTL_MINUTES` | `30` | How long links and temp files live |
| `MAX_FILE_MB` | `200` | Max size of each file |
| `PUBLIC_URL` | auto | Force the base URL used in links and QR codes |
| `UPLOAD_DIR` | `./uploads` | Where temporary files are stored |
| `HOST` | `0.0.0.0` | Bind address (leave default for LAN access) |
| `CORS_ORIGIN` | `*` | Comma-separated browser origins allowed to call the API/socket |
| `VITE_API_BASE_URL` | empty | Backend origin for a split deployment (Vercel) |
| `VITE_SOCKET_URL` | empty | Socket.IO origin; falls back to `VITE_API_BASE_URL` |

Notes:

- Maximum **20 files** per upload (defined in `server/config.js`).
- The client reads the current limits from `/api/config`, so size/count hints update when you change the server config.
- Restart the server after changing `.env`.
- `PUBLIC_URL` must include the frontend port used by the browser. Example for production:
  `PUBLIC_URL=http://192.168.1.20:3001`
- The Vite dev proxy reads `PORT` from the root `.env` automatically.
- In a split deployment, leave `PUBLIC_URL` unset so share links use the frontend origin.
  Set `CORS_ORIGIN` to the Vercel URL and `VITE_API_BASE_URL` / `VITE_SOCKET_URL` to
  the backend URL. Vite bakes these in at build time.

---

## How it works

```
Browser (sender)                     Express + Socket.IO                    Browser (receiver)
      │                                     │                                     │
      ├─ POST /api/sessions/send ──────────►│                                     │
      │  (multipart files)                  ├─ save to uploads/<sessionId>/        │
      │◄──── link + QR + file metadata ─────┤                                     │
      │                                     │                                     │
      │                                     │◄── open /s/<sessionId> ─────────────┤
      │                                     ├── GET session + download ───────────►│
      │                                     │                                     │
      │                                     │         Receive workflow            │
      │                                     │◄─ POST /api/sessions/receive ────────┤
      │                                     ├─ returns /u/<sessionId> + QR         │
      │                                     │                                     │
      │                                     │◄── open /u/<sessionId> ─────────────┤
      │                                     │◄─ upload files ──────────────────────┤
      │                                     ├─ emit "session:files" ──────────────►│ (instant)
```

- **Sessions** are tiny in-memory records (`server/store.js`) with an id, type (`send`/`receive`), file metadata, and an expiry timestamp.
- **Files** are written to `uploads/<sessionId>/` with generated disk names; original names stay in metadata.
- **QR codes** are generated server-side with the `qrcode` package and returned as data URLs.
- **Share URLs** are built by `server/network.js`. The client sends its own origin, and loopback hosts are replaced with the machine's LAN IPv4 address.
- **Real-time updates** use one Socket.IO room per session (`session:<id>`). The receiver joins the room and gets `session:files` events, plus `session:expired` when cleanup runs.
- **Expiry:** a sweeper runs every 10 seconds, removes expired sessions from memory, deletes their folders, and emits `session:expired`. All leftover uploads are also wiped on server start (sessions never survive a restart).

### API routes

| Method | Route | Description |
| --- | --- | --- |
| `POST` | `/api/sessions/send` | Create a send session; multipart field `files` |
| `POST` | `/api/sessions/receive` | Create a receiving session |
| `GET` | `/api/health` | Liveness check for hosting platforms |
| `GET` | `/api/config` | Server upload limits (`maxFiles`, `maxFileBytes`) |
| `GET` | `/api/sessions/:id` | Session metadata + QR code |
| `POST` | `/api/sessions/:id/files` | Upload guest files into a receiving session |
| `GET` | `/api/sessions/:id/files/:fileId` | Download one file |
| `GET` | `/api/sessions/:id/archive` | Download all files as a ZIP |

Socket events: `session:subscribe`, `session:unsubscribe`, `session:files`, `session:expired`.

---

## Project structure

```
quickshare/
├── client/
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/      # Layout, file picker/list, QR panel, progress, states
│   │   ├── hooks/           # countdown, copy, Socket.IO, downloads
│   │   ├── lib/             # API client, formatters, download streaming, socket
│   │   ├── pages/           # Home, Send, Download, Receive, Upload, 404
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config.js            # env + limits
│   ├── index.js             # Express, routes, Socket.IO, cleanup
│   ├── network.js           # LAN IP detection + share URL builder
│   └── store.js             # in-memory sessions + disk cleanup
├── uploads/                 # created at runtime, git-ignored
├── Dockerfile               # backend image for Railway/Render/Fly
├── vercel.json              # frontend-only Vercel build
├── .env.example
├── .gitignore
├── package.json
├── DEPLOYMENT.md            # Vercel + Node host walkthrough
└── README.md
```

---

## Troubleshooting

**Port 3001 already in use**
Change `PORT` in `.env` (for example `PORT=3010`), then restart. In dev, the Vite proxy reads the same value from the root `.env`.

**Phone can't open the link / QR code**
- Confirm both devices are on the same Wi-Fi network (not guest/isolated Wi-Fi).
- Allow Node.js through Windows Firewall for private networks.
- The app uses the detected LAN IPv4 address. If you have multiple adapters (VPN, Docker, virtual machines), it may pick the wrong one. Set `PUBLIC_URL` to the correct address, e.g. `PUBLIC_URL=http://192.168.1.20:3001` for production or `PUBLIC_URL=http://192.168.1.20:5173` in dev, then restart.
- The link must use the frontend port (`5173` in dev, `3001` when served by Express), not the API-only port in a split setup.

**Copy link fails**
Plain-HTTP LAN pages cannot use the modern Clipboard API in some browsers. QuickShare falls back to the legacy copy command; if the browser still blocks it, select the link text and copy manually.

**Vite starts on 5174**
Port 5173 was busy. Share links automatically use the actual page port, so QR codes remain correct.

**Files disappeared**
Sessions expire after `SESSION_TTL_MINUTES` (30 by default), and the uploads folder is cleared whenever the server restarts. That is intentional for this prototype.

---

## Prototype limitations

- No accounts, permissions, or encryption. Anyone who has a link can download the files — use only on a trusted local network.
- Files are temporarily stored on the server (not peer-to-peer WebRTC), then deleted on expiry.
- The session registry is in memory; restarting the server invalidates all links and wipes temp files.
- Downloads are assembled in the browser as Blobs, which is fine for this prototype but not ideal for very large files on low-memory phones.
- The expiry timer starts when a session is created and does not reset on activity.
