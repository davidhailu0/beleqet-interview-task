# Beleqet — Hiring & Freelance Platform

Event-driven job board and freelance marketplace built with **NestJS**, **Next.js 14**, **PostgreSQL**, and **BullMQ** on **Redis**.

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                     Frontend (Next.js 14)                     │
│  http://localhost:3000                                        │
│  app/  →  pages, layouts                                     │
│  components/  →  reusable UI (Header, JobCard, etc.)         │
│  lib/mockData.ts  →  static data (swap for API later)        │
└──────────────────────────┬───────────────────────────────────┘
                           │ HTTP / JSON
                           ▼
┌──────────────────────────────────────────────────────────────┐
│                  Backend (NestJS API)                         │
│  http://localhost:4000/api/v1                                 │
│                                                              │
│  src/                                                         │
│  ├── main.ts              Bootstrap, Swagger, security       │
│  ├── app.module.ts        Root module                        │
│  ├── prisma/              PrismaClient singleton              │
│  ├── common/              Guards, decorators, filters         │
│  └── modules/                                                │
│      ├── auth/            JWT register / login / refresh      │
│      ├── users/           Profiles, company, notifications    │
│      ├── jobs/            Job CRUD + search                   │
│      ├── applications/    Submit → triggers AI workflow       │
│      ├── screening/       BullMQ — OpenAI candidate scoring   │
│      ├── notifications/   BullMQ — Telegram, email, in-app    │
│      ├── analytics/       BullMQ — event logging & stats      │
│      ├── freelance/       Gigs, bids, contracts, milestones   │
│      ├── escrow/          BeleqetSafe — Chapa payments        │
│      ├── wallet/          Freelancer balance & withdrawal     │
│      ├── batch-import/    Dynamic module — bulk job import    │
│      └── queues/          Shared queue name constants         │
└──────────────┬────────────────────────────┬───────────────────┘
               │                            │
               ▼                            ▼
       ┌──────────────┐           ┌──────────────────┐
       │  PostgreSQL   │           │  Redis + BullMQ   │
       │  (database)   │           │  (background jobs) │
       └──────────────┘           └──────────────────┘
```

## Repo structure

```
beleqet-interview-task/
├── backend/                    NestJS API (see backend/README.md)
│   ├── prisma/                 Schema + migrations
│   ├── src/                    Application code
│   ├── .env.example            Environment template
│   └── docker-compose.yml      Postgres + Redis + backend
└── beleqet-jobs-nextjs/        Next.js frontend (see beleqet-jobs-nextjs/README.md)
    ├── app/                    App Router pages
    ├── components/             Reusable UI components
    └── lib/                    Utilities + mock data
```

## Quick start

```bash
# 1. Start infrastructure (PostgreSQL + Redis)
cd backend
docker compose up -d

# 2. Configure environment
cp .env.example .env
# Edit .env and fill in DATABASE_URL, JWT_ACCESS_SECRET, etc.

# 3. Backend setup
pnpm install
pnpm prisma:generate           # Generate Prisma client
pnpm prisma:migrate            # Apply database migrations
pnpm prisma:seed               # Seed demo data
pnpm start:dev                 # http://localhost:4000/api/v1

# 4. Frontend setup (new terminal)
cd ../beleqet-jobs-nextjs
pnpm install
pnpm dev                       # http://localhost:3000
```

**Swagger UI:** http://localhost:4000/api/docs

## Background jobs (BullMQ)

Anything slow runs asynchronously through Redis-backed queues instead of blocking a request:

| Queue | Purpose |
|-------|---------|
| `application-processing` | AI candidate screening with OpenAI |
| `notifications` | Deliver in-app, Telegram, and email notifications |
| `analytics` | Aggregate job/user statistics |
| `escrow` | Payment webhooks, milestone auto-release |
| `wallet` | Balance updates and withdrawal processing |
| `batch-import` | Bulk job import from CSV/JSON |
| `scheduled` | Scheduled maintenance tasks |

## Event flow example

```
POST /applications
  → Application created (status: SUBMITTED)
  → Queue: screen-candidate
    → OpenAI scores candidate (0-100)
    → Auto-shortlist (≥75) or reject (<30)
    → Queue: notify-recruiter, send-in-app, send-telegram
```

## Key features

- **AI-powered screening:** OpenAI evaluates cover letters against job descriptions
- **BeleqetSafe escrow:** Chapa payment gateway with milestone-based release
- **Bulk import:** employers import hundreds of jobs via CSV/JSON as a background job, not a blocking request
- **Multi-channel notifications:** in-app, Telegram bot, and email
- **RBAC:** ADMIN, EMPLOYER, JOB_SEEKER, and FREELANCER roles

## Environment variables

See `backend/.env.example` for the full list. Key variables:

| Variable | Required | Default |
|----------|----------|---------|
| `DATABASE_URL` | ✅ | `postgresql://...` |
| `REDIS_HOST` | ✅ | `localhost` |
| `REDIS_PORT` | ✅ | `6379` |
| `JWT_ACCESS_SECRET` | ✅ | — |
| `OPENAI_API_KEY` | ✅ | — |
| `TELEGRAM_BOT_TOKEN` | Optional | — |
| `CHAPA_SECRET_KEY` | Freelance | — |