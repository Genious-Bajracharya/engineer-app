# Engineer App — Backend

Express + Prisma + Postgres API for the subscription-based engineering desktop app.

## Stack

- Node 20+, TypeScript
- Express 4
- Prisma ORM + PostgreSQL 16
- JWT auth (access + refresh)
- bcrypt password hashing
- Helmet, CORS, rate limiting, zod validation

## Quick start (Docker — recommended)

From the repo root (`engineer-app/`):

```bash
cp .env.example .env       # fill in JWT secrets
docker compose up -d db    # starts Postgres only
cd backend
npm install
npx prisma migrate dev     # creates tables
npm run db:seed            # seeds admin + demo users
npm run dev
```

API is now at `http://localhost:4000`.

To run the API in Docker as well: `docker compose --profile full up -d`.

## Quick start (local Postgres, no Docker)

```bash
createuser -s engineer -P                       # password: engineer_dev
createdb engineer_app -O engineer
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npm run db:seed
npm run dev
```

## Seeded accounts

| Role     | Email                      | Password         | Plan         |
|----------|----------------------------|------------------|--------------|
| Admin    | admin@engineer.app         | Admin@1234       | Enterprise   |
| Engineer | engineer@engineer.app      | Engineer@1234    | Professional |
| Viewer   | viewer@engineer.app        | Viewer@1234      | Free trial   |

## API surface (so far)

| Method | Path                  | Auth | Description |
|--------|-----------------------|------|-------------|
| GET    | `/health`             | —    | Healthcheck |
| POST   | `/api/auth/register`  | —    | Create account, starts 14-day free trial |
| POST   | `/api/auth/login`     | —    | Returns `{ user, accessToken }`, sets `rt` refresh cookie |
| POST   | `/api/auth/refresh`   | cookie | Issues new access token |
| POST   | `/api/auth/logout`    | —    | Clears refresh cookie |
| GET    | `/api/auth/me`        | bearer | Current user + subscription |

Project, admin, and subscription routes land in day 2.

## Useful scripts

- `npm run dev` — tsx watch mode
- `npm run build` — compile to `dist/`
- `npm start` — run compiled output
- `npm run db:migrate` — `prisma migrate dev`
- `npm run db:deploy` — `prisma migrate deploy` (for prod / CI)
- `npm run db:seed` — seed admin + demo users
- `npm run db:studio` — open Prisma Studio
- `npm run typecheck` — strict typecheck without emitting

## Environment

See `.env.example`. The two JWT secrets need to be replaced before any real use — generate them with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Notes

- Refresh tokens are stored in an httpOnly cookie scoped to `/api/auth`. The Electron client will send them via the same cookie store.
- Login logs (`login_logs` table) record every attempt — success or failure — for the admin audit view.
- The trial length lives in `src/config.ts` (`trial.days`).
