# Alexandria Municipal Library — Library Management System (Nx Monorepo)

Full-stack Library Management System built with **PostgreSQL 18.7**, **Flyway 13.9**, **NestJS 12** (`pg` pool, no ORM), **React 19 + Mantine 9 + TanStack Query 5**, and **Nx 24**.

## Quick Start (Development)

```bash
# 1. Install dependencies
npm install

# 2. Start PostgreSQL 18.7 and run Flyway migrations
npm run db:up

# 3. Load deterministic seed data (password for all demo accounts: Library@2026)
npm run db:seed

# 4. Start API (http://localhost:3000/api) and Web (http://localhost:4200) together
npm run dev
# Or run each individually:
# npm run dev:api
# npm run dev:web
```

## Full Docker Stack

```bash
docker compose --profile full up --build -d
```

- Web UI: `http://localhost:8080`
- API: `http://localhost:3000/api`

## Demo Credentials (Password: `Library@2026`)
- **Admin:** `admin@library.edu`
- **Staff:** `amira.staff@library.edu`
- **Member:** `nadia.hassan@example.com`

## Testing

```bash
npm run test:db     # Real PostgreSQL triggers, functions, and constraints
npm run test:e2e    # NestJS + Supertest E2E against real PostgreSQL
npm run test:web    # React component tests (Vitest + Testing Library)
npm run lint        # oxlint across apps/ and libs/
npm run build       # Nx build for all projects
```
