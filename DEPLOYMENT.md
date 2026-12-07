# Deploying QuickShare

## Current deployment

| Piece | URL |
| --- | --- |
| Frontend (Vercel) | https://quickshare-nine.vercel.app |
| Backend (Railway) | https://quickshare-production-b6b466bb.up.railway.app |
| Backend health | https://quickshare-production-b6b466bb.up.railway.app/api/health |

- Vercel project: `shivam-kumars-projects-85440450/quickshare`
- Railway project: `quickshare` / service `quickshare` / volume `quickshare-volume` at `/data`
- `CORS_ORIGIN` allows the production domain plus the project's preview domains.

Redeploy after code changes:

```bash
cd quickshare
npx vercel --prod
npx @railway/cli up --service quickshare
```

Inspect backend variables or logs:

```bash
npx @railway/cli variable list --service quickshare --kv
npx @railway/cli logs --service quickshare --lines 100
```

---

QuickShare runs as two pieces:

```text
Browser ──► Vercel (static React app) ──► API + Socket.IO on a Node host
                     │                              │
                     └── share links / QR codes ────┘
                                  uploads ──► persistent volume
```

The Vercel part is free and static. The backend must run on a normal, always-on
Node process with a persistent disk, because QuickShare keeps sessions in memory
and files on local disk.

> **Do not deploy the Express server as a Vercel Function.** Vercel Functions
> have an ephemeral filesystem, a 4.5 MB request-body limit, no reliable
> background timer, and instances do not share memory. Uploads and sessions
> would break. The frontend-only Vercel deployment below avoids all of that.

---

## 1. Deploy the backend

Use **Railway** (easiest), **Render**, or **Fly.io**. Each needs:

| Setting | Value |
| --- | --- |
| Start command | `npm start` (or the included `Dockerfile`) |
| Health check | `/api/health` |
| Volume mount | `/data` (Railway/Fly) or `/var/data` (Render) |
| `UPLOAD_DIR` | `/data/uploads` or `/var/data/uploads` |
| `HOST` | `0.0.0.0` |
| `PORT` | set automatically by the host |
| `CORS_ORIGIN` | your Vercel URL (add it after step 2) |
| `SESSION_TTL_MINUTES` | `30` |
| `MAX_FILE_MB` | `200` |

Leave `PUBLIC_URL` unset. Share links then use the browser's origin — the Vercel
URL — which is exactly what we want.

### Railway (recommended)

```bash
npm i -g @railway/cli
railway login
cd quickshare
railway init
railway up
```

1. Open the service, add a **Volume** mounted at `/data`.
2. Add the environment variables above (`UPLOAD_DIR=/data/uploads`).
3. Generate a public domain under **Settings → Networking**.
4. Note the URL, e.g. `https://quickshare-api.up.railway.app`.

The included `Dockerfile` is used automatically. Keep **one replica** only:
sessions and files are not shared between instances.

### Render

1. Create a **Web Service** from the repository.
2. Runtime: **Node**. Build: `npm install`. Start: `npm start`.
3. Add a **Persistent Disk** mounted at `/var/data` (requires a paid instance;
   the free plan has an ephemeral disk and spins down).
4. Set `UPLOAD_DIR=/var/data/uploads`, `CORS_ORIGIN=...`, and the other env vars.
5. Health check path: `/api/health`.

### Fly.io

```bash
fly launch --no-deploy          # detects the Dockerfile
fly volumes create quickshare_data --size 1 --region sin
```

Add to `fly.toml`:

```toml
[mounts]
  source = "quickshare_data"
  destination = "/data"

[http_service]
  internal_port = 3001
  force_https = true
  auto_stop_machines = false
  auto_start_machines = true
  min_machines_running = 1
```

Then:

```bash
fly secrets set CORS_ORIGIN=https://YOUR-APP.vercel.app
fly deploy
fly apps open
```

Run a single machine. `fly scale count 1` if needed.

---

## 2. Deploy the frontend to Vercel

The repository includes `vercel.json`, which builds only `client/` and serves
`client/dist` with SPA routing.

### Dashboard

1. **Add New Project** → import this repository.
2. Leave **Root Directory** empty (the root `vercel.json` handles the client).
3. Framework preset: **Other** (auto-detected settings are overridden).
4. Add environment variables for **Production** and **Preview**:

   ```env
   VITE_API_BASE_URL=https://quickshare-api.up.railway.app
   VITE_SOCKET_URL=https://quickshare-api.up.railway.app
   ```

   These are baked in at build time, so redeploy after changing them.
5. Deploy. Note the URL, e.g. `https://quickshare.vercel.app`.

### CLI

```bash
cd quickshare
npx vercel
npx vercel env add VITE_API_BASE_URL production
npx vercel env add VITE_SOCKET_URL production
npx vercel --prod
```

The CLI prompts for login on first use.

---

## 3. Wire the two together

1. Set the backend's `CORS_ORIGIN` to the Vercel URL:
   `CORS_ORIGIN=https://quickshare.vercel.app`.
2. For Vercel preview deployments, either add each preview URL or allow
   wildcards:
   `CORS_ORIGIN=https://quickshare.vercel.app,https://*.vercel.app`.
3. Restart/redeploy the backend after changing env vars.
4. Open the Vercel URL and run both flows.

`CORS_ORIGIN=*` also works for a quick test, but it lets any website call your
API. Set the real origin for production.

---

## Verify the deployment

- `https://YOUR-BACKEND/api/health` returns `{"ok":true,...}`.
- The Vercel page loads with no console CORS errors.
- **Send:** upload two files; the generated link starts with the Vercel domain;
  open it on a phone, then download individual files and the ZIP.
- **Receive:** open the owner page on one device, the `/u/...` link on another,
  upload a file, and confirm it appears live without refreshing.
- Links expire after 30 minutes and the files disappear from disk.

### Common errors

| Symptom | Fix |
| --- | --- |
| `blocked by CORS policy` | `CORS_ORIGIN` does not match the Vercel origin exactly (scheme + host, no trailing slash). |
| Socket connects then disconnects | `VITE_SOCKET_URL` is missing or points at the wrong host; check the browser Network → WS tab. |
| 404 on refresh at `/s/...` | `vercel.json` rewrites missing, or a Root Directory was set so the root config was ignored. |
| Uploads disappear after a while | Backend has no persistent volume, or the host restarted (sessions are in memory). |
| Sessions vanish after idle | Free hosting spun the service down. Use an always-on instance. |

---

## Notes and limits of this architecture

- One backend instance only. In-memory sessions and local files do not scale
  horizontally.
- Restarting or redeploying the backend wipes active sessions (by design).
- The Vercel frontend is static, so Vercel's 4.5 MB body limit does not apply to
  uploads; files go straight to the Node backend. The app limit is
  `MAX_FILE_MB` (200 MB) and 20 files per transfer.
- Share links point at Vercel; the API and downloads point at the backend.
- There is no authentication or encryption end to end. Anyone with a link can
  download the files. Use only for trusted transfers.
