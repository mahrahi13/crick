# Village Cricket Live (VCL)

**YOUR GAME. YOUR BROADCAST.**

Professional live cricket scoring and broadcasting platform for Bangladesh —
ball-by-ball mobile scoring, studio-grade OBS overlays, public live scorecards
and tournament analytics.

- **Frontend:** React + Vite + Tailwind CSS + Framer Motion + Lucide React
- **Backend (Phase 2+):** Node.js + Express on Google Cloud Run, Firebase Admin SDK
- **Database:** Cloud Firestore (project `chatz-9e762`) with realtime listeners
- **Auth:** Firebase Authentication (ADMIN / SCORER / VIEWER roles)
- **Storage:** Firebase Storage (logos, player photos)
- **Hosting:** Google Cloud Run

## Brand

| Token | Color |
| --- | --- |
| Dark Navy | `#071426` |
| Secondary Navy | `#10233D` |
| Electric Cyan | `#00D9FF` |
| Orange | `#FF8A24` |

Logo: original SVG brand mark in `public/vcl-logo.svg` (ball + broadcast signal ring).

## Local development

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build in dist/
```

The Firebase web config lives in `src/config/firebase.js` (public client
configuration, safe to ship to the browser; Admin credentials are never
included in frontend code).

## One-time Firebase console actions (required before auth works)

1. Open https://console.firebase.google.com → project **chatz-9e762**
2. **Authentication → Sign-in method → enable "Email/Password"**
3. **Authentication → Users → Add your first ADMIN user** (email + password)
4. **Firestore Database → Create database** (production mode) — if not already created

These are manual console actions that need the project owner's authorization;
nothing in this repo can perform them.

## Roadmap (phases)

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Setup, branding, responsive shell, admin dashboard | **DONE** |
| 2 | Firebase Auth, roles, Firestore rules, audit logs, Cloud Run backend | **DONE (code)** |
| 3 | Tournament / team / player / match management | **DONE** |
| 4 | Cricket scoring engine + automated tests | **DONE** (25/25 tests pass) |
| 5 | Mobile scoring panel + offline sync (IndexedDB) | **DONE** |
| 6 | OBS broadcast overlay system | **DONE** |
| 7 | Public live score + full scorecards | Pending |
| 8 | Statistics, points tables, leaderboards | Pending |
| 9 | QA, optimization, Cloud Run deployment | Pending |

## Security files

- `firestore.rules` — role-based rules (deploy in Phase 2; shown for review)
- `firestore.indexes.json` — composite indexes
- `storage.rules` — image upload rules

```bash
# deploy rules (ONLY after review + your approval, Phase 2):
firebase deploy --only firestore:rules,firestore:indexes,storage
```

No destructive database operations are performed by this repository.

## Testing

```bash
npm test    # 25 automated scoring-engine tests (node --test)
```

Covers: runs & strike rotation, wides, no-balls, byes, leg-byes, penalty runs,
all 11 dismissal types, bowler credit rules, over & innings completion,
partnerships, fall of wickets, target calculation, chase/defended results, CRR/RRR,
undo via event replay, and event immutability.

## Phase 5 — Offline scoring

`src/offline/idbQueue.js` — IndexedDB queue: every event is written to the device
FIRST (durable), with unique `eventId` + monotonic `seq`, status
`pending → syncing → synced | failed`. **Failed events are never discarded**;
only synced ones are pruned (after 7 days).

`src/hooks/useMatchScoring.js` — sequential sync to
`matches/{id}/deliveries/{eventId}` (doc ID = eventId, so duplicate syncs are
impossible), live `onSnapshot` stream back, engine state = fold of
server ∪ local events deduped by eventId. Reconnect on `online` event plus a
15s retry loop; `RETRY NOW` button for manual recovery.

`/admin/scoring` — mobile-first panel: match picker, large run buttons,
wide/no-ball/bye/leg-bye, all 11 wicket types, end/second innings, swap/undo
(undo only removes pre-sync local events; synced history is immutable and
corrected via the audit-preserving corrections API), online/offline badge,
pending/syncing/synced/failed counter strip, and a visible device queue log.

## Phase 6 — OBS broadcast system

- **Route:** `/overlay/:matchId` — transparent background, no login, realtime
  via Firestore listeners (never needs a refresh).
- **Layouts:** standard 16:9 (1920×1080), `?layout=compact` lower third
  (1920×220), `?layout=vertical` 9:16 (1080×1920).
- **Auto animations:** FOUR / SIX / WICKET spring-in flashes fire straight
  from the live delivery stream. Reconnect-safe: the last flashed eventId is
  persisted in sessionStorage, so refreshing or reconnecting never replays
  an old animation.
- **Manual graphics** (broadcast control panel `/admin/broadcast`): match
  intro, toss result, strategic break, innings break, match result, player of
  the match, plus a custom graphic with title/subtitle. Triggers write to
  `matches/{id}/broadcast_settings/current` with a monotonically increasing
  `triggerSeq` — each connected overlay shows the graphic exactly once.
- **OBS setup:** the control panel shows the exact browser-source URL +
  resolution per layout with a copy button.

## Phase 2 — Authentication, roles & backend

- **Roles:** `users/{uid}.role` = `ADMIN | SCORER | VIEWER`, read live by the app (`useAuth`).
- **Bootstrap:** `server/scripts/seedFirstAdmin.js` (non-destructive, merges one document) — see file header for the exact console steps.
- **User Management:** `/admin/users` — list users, change roles, view the append-only `activity_logs` audit trail. Writes fail honestly with an explanation until rules are deployed.
- **Backend:** `server/` — Express + firebase-admin on Cloud Run.
  - `GET /health` (no auth), `POST /api/auth/verify`, `POST /api/matches`,
    `POST /api/matches/:id/scoring-events` (idempotent via `eventId`, transaction-guarded),
    `POST /api/matches/:id/corrections` (audit-preserving), `POST /api/tournaments`.
  - ID-token verification, server-side role validation, request validation, rate limiting,
    structured logging, graceful shutdown. Credentials: Application Default
    Credentials only — no private keys in code or images.
- **Build & deploy (backend):**

```bash
cd server && npm install
# local:  GOOGLE_APPLICATION_CREDENTIALS=../vcl-admin-key.json npm start
gcloud run deploy vcl-backend --source . --region asia-south1 \
  --allow-unauthenticated   # health check only; all mutating routes still require an ID token
```

## Phase 9 — QA pass, bundle optimization & Cloud Run deployment

### QA results (all green)
- Frontend build: 1,989 modules, **all chunks < 500 kB** (see split below), tests **31/31 pass** (`npm test`).
- Backend smoke (no credentials): `GET /health` → 200 + `firebase` flag; every `/api/*` route fails closed with `401 missing_bearer_token`; unknown paths → 404 JSON; `SIGTERM` → graceful shutdown.
- Delivery schema unified: the backend `POST /api/matches/:id/scoring-events` now stores delivery docs **flat** (same shape the offline-first client writes via the Firestore SDK), so the overlay, public live pages and standings all read one consistent schema. Includes `clientSeq` for deterministic ordering.
- Rate limiter: stale windows are now evicted (bounded memory per Cloud Run instance).

### Bundle split (`vite.config.js` manualChunks)
| chunk | size (min) | gzip |
|---|---|---|
| app code (`index-*.js`) | ~153 kB | ~40 kB |
| `react-vendor` | ~165 kB | ~54 kB |
| `firebase-firestore` | ~233 kB | ~53 kB |
| `firebase-core` | ~162 kB | ~43 kB |
| `firebase-auth` | ~121 kB | ~25 kB |
| `animation` (framer-motion) | ~114 kB | ~38 kB |

Vendor chunks change rarely → long browser caching between app releases.

### Deploy — Firebase (frontend + security rules)
```bash
npm run build                      # dist/
firebase deploy --only hosting     # if firebase.json hosting target configured
firebase deploy --only firestore:rules,firestore:indexes,storage
```
Before hosting deploy, set `firebase.json` → `hosting.rewrites` so SPA routes
(`/live/*`, `/scorecard/*`, `/overlay/*`) all serve `index.html`.

### Deploy — Cloud Run (backend)
```bash
# from the project root (Dockerfile builds server/)
gcloud run deploy vcl-backend \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --min-instances 0 --max-instances 3 \
  --set-env-vars NODE_ENV=production
gcloud run services describe vcl-backend --region asia-south1 --format 'value(status.url)'
```
- No keys are committed: the service uses its **Cloud Run service identity** (ADC).
  Grant it `datastore.user` (+ `firebaseauth.admin` if the verify/role endpoints
  read Auth) via the IAM console.
- Update the frontend to call the Cloud Run URL for server-validated endpoints;
  the offline scoring path writes via the Firestore SDK directly and is unaffected.
- Scoring events remain idempotent by `eventId`; duplicates return
  `{ ok: true, duplicate: true }` (200), never apply twice.

### Post-deploy checklist
1. `curl https://<run-url>/health` → `{"ok":true,...}`.
2. Deploy rules, then sign in and confirm the dashboard reads tournaments/teams/players.
3. Create a match, score a few deliveries on mobile (airplane-mode test: queue
   shows pending, events sync on reconnect, none ever dropped).
4. Add the overlay URL to OBS and trigger a graphic from Broadcast Control.
5. Open `/live`, `/live/<matchId>`, `/scorecard/<matchId>` signed-out.
6. Points table + player stats populate after a completed match.

## Deploy (Bangla guide)

See [DEPLOYMENT_BN.md](DEPLOYMENT_BN.md) for the full step-by-step
GitHub -> Vercel -> Firebase live deployment guide in Bangla.
