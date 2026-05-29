# Engineer Desk

A secure subscription-based desktop application for civil engineers. Built with Electron, Next.js, Express, and PostgreSQL.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  Desktop (Electron)                                             │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  Renderer: Next.js 16 (React 19, Tailwind 4, shadcn/ui)  │  │
│  │  – Auth pages (login, register)                           │  │
│  │  – Dashboard (overview, projects, admin)                  │  │
│  │  – Token stored via Electron safeStorage (OS keychain)    │  │
│  └────────────────────┬──────────────────────────────────────┘  │
│  Main process         │ IPC (contextBridge)                     │
│  – BrowserWindow      │ safeStorage encrypt/decrypt             │
│  – Session & CORS     │                                         │
└───────────────────────┼─────────────────────────────────────────┘
                        │ HTTP + httpOnly cookie (refresh token)
                        ▼
┌─────────────────────────────────────────────────────────────────┐
│  Backend (Express 4 + TypeScript)                               │
│  – JWT auth (access 15m / refresh 7d)                          │
│  – bcrypt password hashing (cost 12)                           │
│  – Role-based access: ADMIN / ENGINEER / VIEWER                │
│  – Subscription gates: FREE_TRIAL / PROFESSIONAL / ENTERPRISE  │
│  – Rate limiting, Helmet, Zod validation                       │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │  Prisma ORM                                               │  │
│  │  ┌──────────┐ ┌──────────────┐ ┌─────────┐ ┌──────────┐ │  │
│  │  │  users   │ │subscriptions │ │projects │ │login_logs│ │  │
│  │  └──────────┘ └──────────────┘ └─────────┘ └──────────┘ │  │
│  └───────────────────────────────────────────────────────────┘  │
│                           │                                     │
│                    PostgreSQL 15+                               │
└─────────────────────────────────────────────────────────────────┘
```

## Tech Stack

| Layer      | Technology                                    |
|------------|-----------------------------------------------|
| Desktop    | Electron 33, electron-builder                 |
| Frontend   | Next.js 16, React 19, Tailwind CSS 4          |
| UI         | shadcn/ui (Base UI), lucide-react             |
| State      | React Context + axios interceptors            |
| Backend    | Express 4, TypeScript, Prisma ORM             |
| Auth       | JWT (access + refresh), bcrypt               |
| Database   | PostgreSQL 15+ (Docker or local Homebrew)     |
| Container  | Docker Compose                                |

## Prerequisites

- Node.js 20+
- PostgreSQL 15+ (local or via Docker)
- npm 10+
- Docker Desktop *(optional — for containerised DB)*

## Setup

### 1. Clone and install

```bash
git clone <repo-url> engineer-app
cd engineer-app
npm run setup
```

### 2. Environment variables

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Edit `backend/.env` and replace the JWT secrets:

```bash
# generate two separate secrets
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

```env
JWT_ACCESS_SECRET=<output-1>
JWT_REFRESH_SECRET=<output-2>
```

### 3. Database

**Docker (recommended):**

```bash
docker compose up -d db
# waits for healthcheck — Postgres is ready when the container is healthy
```

**Homebrew:**

```bash
brew services start postgresql@15
psql -d postgres -c "CREATE ROLE engineer LOGIN PASSWORD 'engineer_dev' CREATEDB;"
psql -d postgres -c "CREATE DATABASE engineer_app OWNER engineer;"
```

### 4. Migrate and seed

```bash
cd backend
npx prisma migrate deploy   # or: npx prisma migrate dev --name init
npm run db:seed
cd ..
```

This creates three demo accounts:

| Role     | Email                  | Password       | Plan         |
|----------|------------------------|----------------|--------------|
| Admin    | admin@engineer.app     | Admin@1234     | Enterprise   |
| Engineer | engineer@engineer.app  | Engineer@1234  | Professional |
| Viewer   | viewer@engineer.app    | Viewer@1234    | Free Trial   |

## Running the app

### Web (Next.js + Express — no Electron)

```bash
# two separate terminals:
cd backend && npm run dev    # API on :4000
cd frontend && npm run dev   # UI  on :3000
```

Open [http://localhost:3000](http://localhost:3000).

### Desktop (Electron dev mode)

Requires the backend and Next.js dev server to be running first:

```bash
# terminal 1
cd backend && npm run dev

# terminal 2
cd frontend && npm run dev

# terminal 3 (after ~8 seconds)
cd electron && npm run dev
```

Or all at once from the root:

```bash
npm run electron:dev
```

### Build the desktop installer

```bash
npm run electron:build
```

This runs `next build` (static export to `frontend/out/`) then `electron-builder`.
Output goes to `release/`:

| Platform | Artifact                        |
|----------|---------------------------------|
| macOS    | `Engineer Desk-1.0.0.dmg`       |
| Windows  | `Engineer Desk Setup 1.0.0.exe` |
| Linux    | `Engineer Desk-1.0.0.AppImage`  |

## API Reference

| Method | Path                              | Auth    | Notes                             |
|--------|-----------------------------------|---------|-----------------------------------|
| GET    | `/health`                         | —       | Healthcheck                       |
| POST   | `/api/auth/register`              | —       | Creates account + 14-day trial    |
| POST   | `/api/auth/login`                 | —       | Returns `accessToken`, sets cookie|
| POST   | `/api/auth/refresh`               | cookie  | Rotates tokens                    |
| POST   | `/api/auth/logout`                | —       | Clears cookie                     |
| GET    | `/api/auth/me`                    | bearer  | Current user + subscription       |
| GET    | `/api/projects`                   | bearer  | List projects (role-filtered)     |
| POST   | `/api/projects`                   | bearer  | Create project (plan limits apply)|
| PUT    | `/api/projects/:id`               | bearer  | Edit (owner or admin only)        |
| DELETE | `/api/projects/:id`               | bearer  | Delete (owner or admin only)      |
| GET    | `/api/admin/stats`                | admin   | Dashboard stats                   |
| GET    | `/api/admin/users`                | admin   | List users (searchable)           |
| PATCH  | `/api/admin/users/:id/role`       | admin   | Change role                       |
| PATCH  | `/api/admin/users/:id/active`     | admin   | Activate / deactivate             |
| PATCH  | `/api/admin/users/:id/subscription` | admin | Manage plan + expiry             |
| DELETE | `/api/admin/users/:id`            | admin   | Delete user                       |
| GET    | `/api/admin/login-logs`           | admin   | Paginated login audit log         |

## Subscription plan limits

| Feature          | Free Trial | Professional | Enterprise |
|------------------|:----------:|:------------:|:----------:|
| Max projects     | 3          | 50           | Unlimited  |
| Export           | —          | ✓            | ✓          |
| Trial period     | 14 days    | —            | —          |

## Security highlights

- Passwords hashed with bcrypt (cost 12)
- JWT access token (15 min TTL) stored in memory + encrypted via OS keychain in Electron
- Refresh token in httpOnly cookie scoped to `/api/auth`
- Rate limiting on all `/api/auth/*` routes (30 req / 15 min)
- Helmet security headers
- Zod input validation on every endpoint
- All credentials and secrets in env vars — never committed
- Login attempts (success + failure) logged for admin audit

## Project structure

```
engineer-app/
├── docker-compose.yml          # Postgres + optional backend container
├── package.json                # Root: orchestration scripts
├── backend/
│   ├── Dockerfile
│   ├── prisma/
│   │   ├── schema.prisma       # User, Subscription, Project, LoginLog
│   │   ├── migrations/
│   │   └── seed.ts
│   └── src/
│       ├── index.ts            # Express app
│       ├── config.ts           # Env loader
│       ├── db.ts               # Prisma singleton
│       ├── middleware/         # auth.ts, error.ts
│       ├── routes/             # auth.ts, projects.ts, admin.ts
│       └── utils/              # jwt.ts, password.ts, validation.ts, plans.ts
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── (auth)/         # login, register
│       │   └── dashboard/      # overview, projects, admin
│       ├── components/         # sidebar-nav, project-form, ui/*
│       └── lib/                # api.ts, auth-context.tsx, types.ts
├── electron/
│   ├── main.js                 # Main process + safeStorage IPC
│   └── preload.js              # contextBridge API
├── release/                    # Built installers (git-ignored)
└── screenshots/
```
