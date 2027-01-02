# Contact Sheet

Contact Sheet is a photo-sharing workspace for event teams. Team members upload photos to assigned events, the lead selects and publishes a gallery, and customers open it using a link and six-digit PIN.

[Open the web app](https://photo-sharing-platform-five.vercel.app/)

## Try it locally

Use Node.js 22. In the first terminal, set up the Express API and SQLite database. Run these commands from the repository root.

~~~bash
cd backend
cp .env.example .env
npm ci
npm run prisma:generate
npm run prisma:migrate
npm run seed
npm run dev
~~~

In a second terminal, start the React frontend.

~~~bash
cd frontend
cp .env.example .env
npm ci
npm run dev
~~~

Open [localhost:5173](http://localhost:5173). The API runs on port 4000 by default. The seed script prints the credentials for both roles and the published demo gallery PIN. The seed command requires local SQLite and local photo storage. It creates sample galleries from the bundled scenery images.

| Role | What to try |
| --- | --- |
| Admin | Create an event, assign a member, select photos, and publish a gallery |
| Team member | Open an assigned event and upload photos |
| Customer | Visit the link the admin shares and enter the PIN |

Publishing saves a snapshot of the selected photos. Later workspace changes appear in the customer gallery after the admin publishes another snapshot.

## How the application is organized

| Component | Responsibility |
| --- | --- |
| [frontend/](frontend/) | React, Vite, and TypeScript interface for staff and customers |
| [backend/src/app.ts](backend/src/app.ts) | Express application and API routes |
| [backend/src/lib/access.ts](backend/src/lib/access.ts) | Event access checks for the creating admin and assigned team members |
| [backend/prisma/schema.prisma](backend/prisma/schema.prisma) | Users, events, assignments, photos, and gallery snapshots |
| [backend/src/lib/storage.ts](backend/src/lib/storage.ts) | Local files and private hosted storage drivers |

The database stores photo metadata and publication state. Image files live in the configured storage driver. Gallery access validates a hashed PIN and only returns photos in the published snapshot.

## Configuration and tests

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLite locally or PostgreSQL for hosting |
| `JWT_SECRET` and `JWT_EXPIRES_IN` | Server-side signing secret and staff session duration |
| `PORT`, `PUBLIC_APP_URL`, and `CORS_ORIGIN` | API port, gallery origin, and allowed frontend origins |
| `STORAGE_DRIVER` | Local disk by default, or `s3` for an S3-compatible service |
| `VITE_API_URL` | API base URL for the frontend |

See the [backend example](backend/.env.example) and [frontend example](frontend/.env.example). From `backend/`, run `npm test` after applying the schema to a local test database. The suite exercises authentication, event authorization, gallery publication, and PIN checks.

## Deploy on Vercel

Set `backend` as the Vercel project root, allow access to files outside it, and use Node.js 22. The [build script](backend/scripts/build-vercel.sh) builds the frontend and serves it alongside Express. Set `DATABASE_URL` for a dedicated PostgreSQL database and configure a strong server-side `JWT_SECRET`.

For S3-compatible storage, set `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, and `AWS_SECRET_ACCESS_KEY`. Set `S3_ENDPOINT` for a compatible provider that requires a custom endpoint. The hosted Supabase option uses the [photo-storage Edge Function](supabase/functions/photo-storage/index.ts), a private `event-photos` bucket, and server-side `PHOTO_STORAGE_URL` and `PHOTO_STORAGE_TOKEN`. The hosted uploader accepts up to 4 MiB per photo. Set the same server-only `PHOTO_STORAGE_TOKEN` of at least 32 characters in the API environment and in the Supabase Edge Function secrets. Deploy the current Edge Function with the API so failed batches can delete staged files. An S3-compatible deployment needs `s3:DeleteObject` on its photo bucket for the same cleanup.

For a new empty production schema, generate a PostgreSQL variant of the checked-in schema and apply it from `backend/` with the intended database URL.

~~~sh
sed 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma > prisma/production.prisma
npx prisma db push --schema prisma/production.prisma
~~~

Gallery PINs are shared by event. PIN attempts currently have no rate limit or expiry. The implementation is a challenge submission with a single-page gallery and full-size image delivery.
