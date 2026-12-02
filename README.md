# Contact Sheet — Photo Sharing Platform


A full-stack submission for the TrizenAI Full-Stack Internship Challenge: a
photography/event team collaboratively uploads photos, a Lead/Admin curates
and publishes a PIN-protected gallery, and a customer views it with just a
link and a PIN — no account needed.

[Open Contact Sheet on Vercel](https://photo-sharing-platform-five.vercel.app)

## 1. Project overview
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, JWT auth.
- **Frontend:** React (Vite, TypeScript), React Router, plain CSS (no UI
  framework — a small custom design system, see `frontend/src/styles/tokens.css`).
- **Database:** SQLite by default (zero setup, file-based) — schema is
  written to be portable to PostgreSQL with a one-line change.
- **Photo storage:** an abstraction layer (`backend/src/lib/storage.ts`)
  with local disk and private S3-compatible drivers. Only photo
  *metadata* is ever stored in the database, never binary image data.

## 2. System architecture

```
 ┌────────────┐        HTTPS/JSON        ┌───────────────┐       ┌────────────┐
 │  React SPA │ ───────────────────────► │  Express API  │ ────► │  Database  │
 │  (Vite)    │ ◄─────────────────────── │ (JWT-secured) │       │ (SQLite/PG)│
 └────────────┘                          └───────┬───────┘       └────────────┘
                                                  │
                                          ┌───────▼────────┐
                                          │ Storage driver  │
                                          │ (local / S3)    │
                                          └─────────────────┘
```

- Auth: stateless JWT bearer tokens issued at register/login, decoded by
  `authenticate` middleware, role-gated by `requireRole("ADMIN" | "MEMBER")`.
- Access control: every event-scoped route re-checks that the caller is
  either the Admin who created the event or a Team Member explicitly
  assigned to it (`src/lib/access.ts`) — this is what stops a user from
  reaching another team's event just by guessing an ID.
- Gallery publish is a **snapshot**: publishing copies the currently
  selected photo IDs into a `GalleryPhoto` join table and issues a fresh
  6-digit PIN (bcrypt-hashed, never stored in plaintext). Re-selecting
  photos in the workspace afterward does not change what's already live
  until the Admin re-publishes.
- The public gallery routes (`/api/public/gallery/*`) carry no auth at
  all by design — the PIN *is* the access control — and only ever return
  photos that were part of that snapshot.

### Database schema

```
User (id, name, email, passwordHash, role[ADMIN|MEMBER])
Event (id, name, createdBy → User)
EventMember (eventId, userId)              — join table: who's on which event
Photo (id, eventId, uploadedById, filename, storageKey,
       storageLocation, mimeType, fileSize, selected, createdAt)
Gallery (id, eventId [unique], slug [unique], pinHash, publishedAt)
GalleryPhoto (galleryId, photoId)          — snapshot of what was published
```

See `backend/prisma/schema.prisma` for the full source of truth.

## 3. Local setup

Use Node.js 22.

### Backend

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init   # creates dev.db and applies the schema
npm run seed                         # optional: demo accounts + a sample gallery
npm run dev                          # http://localhost:4000
```

### Frontend

```bash
cd frontend
cp .env.example .env    # VITE_API_URL should point at the backend above
npm install
npm run dev              # http://localhost:5173
```

### Running tests

```bash
cd backend
npm test
```

Tests use Vitest + Supertest against the same Express app used in
production (`src/app.ts`), hitting the real SQLite database configured in
`.env`, with randomly generated emails per run so they never collide.
Coverage includes: registration/login, rejecting bad credentials, blocking
unauthenticated requests, a Team Member being blocked from creating events
or publishing galleries, a non-member being blocked from viewing an event,
one Admin being blocked from managing another Admin's event, publishing a
gallery, rejecting the wrong PIN, accepting the correct PIN, and confirming
photos left out of publishing never appear via the public endpoint.

## 4. Environment variables

**Backend (`backend/.env`)** — see `.env.example` for the full list:
`DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, `STORAGE_DRIVER`,
`AWS_*` (only if `STORAGE_DRIVER=s3`), `CORS_ORIGIN`.

**Frontend (`frontend/.env`)**: `VITE_API_URL` — the backend's base URL.

## 5. Vercel deployment

Use `backend` as the project root and enable access to files outside that directory.
The build compiles the React app from `frontend` and serves Express at the same origin.
Use Node 22. Configure `DATABASE_URL` for a dedicated PostgreSQL schema and set a strong
`JWT_SECRET`. For private uploads, configure `AWS_REGION`, `AWS_S3_BUCKET`,
`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. Set `S3_ENDPOINT` for compatible
providers. The gallery and event listing issue 15-minute signed image URLs.
The hosted uploader sends one photo per request with a 4 MiB limit per photo.

The hosted deployment uses a dedicated Supabase project. Its private `event-photos`
bucket is accessed through the `photo-storage` Edge Function. The server uses
`PHOTO_STORAGE_URL` and `PHOTO_STORAGE_TOKEN` for this driver. For a new installation,
generate a random token, put its SHA-256 fingerprint in the Edge Function, deploy the
function with its built-in bearer-token check, and POST to it once with the token to
initialize the bucket. Keep the token only in Vercel server environment variables.

Initialize a fresh, empty production schema once from `backend` with its database URL set:

```sh
sed 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma > prisma/production.prisma
npx prisma db push --schema prisma/production.prisma
```

## 6. Demo credentials (after running `npm run seed`)

- **Admin/Lead:** `admin@demo.com` / `Passw0rd!`
- **Team Member:** `member@demo.com` / `Passw0rd!`
- **Demo gallery:** `/gallery/abc123`, PIN `482917`

## 7. Known limitations

- **No image resizing/thumbnails, pagination, or CDN** — listed as
  optional/bonus items in the brief and intentionally deprioritized in
  favor of the core workflow being solid.
- **Gallery PINs are per-event, not per-viewer**, and there's no
  expiration or rate-limiting on PIN attempts yet — worth adding before
  any real production use.
## 8. Explaining scenario handling

| Scenario from the brief | How it's handled |
|---|---|
| User accesses another event | `assertEventAccess` returns 403 on every event-scoped route |
| Team Member tries to publish a gallery | blocked by `requireRole("ADMIN")` on the publish route |
| Failed photo upload | multer file-type/size limits + try/catch return a 400/500 with a clear message |
| Incorrect gallery PIN | bcrypt compare fails → 401, generic message (no hints) |
| Access to unpublished photos | public endpoint only ever reads from the `GalleryPhoto` snapshot, never raw `Photo` rows |
