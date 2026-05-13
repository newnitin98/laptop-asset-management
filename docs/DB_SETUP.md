# DB SETUP - Docker Desktop + Prisma

## 1. Prerequisites

- Docker Desktop installed and running
- Node.js 20+
- `npm install` completed

## 2. Environment

Copy [.env.example](</D:/Automation tool/laptop-asset-management/.env.example>) to `.env` and adjust only if needed.

Default database settings:

```env
POSTGRES_DB=itam
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_PORT=55432
DATABASE_URL=postgresql://postgres:postgres@localhost:55432/itam?schema=public
SHADOW_DATABASE_URL=postgresql://postgres:postgres@localhost:55432/itam_shadow?schema=public
```

Next.js runtime note:
- `.env.local` overrides `.env` if it exists.
- If Prisma auth fails but Docker is healthy, check that the effective `DATABASE_URL` is not still pointing at an older local Postgres instance on `5432`.

## 3. Start PostgreSQL

```bash
npm run db:up
```

This starts the `postgres:15-alpine` container defined in [docker-compose.yml](</D:/Automation tool/laptop-asset-management/docker-compose.yml>).

## 4. Apply migrations

```bash
npm run db:migrate
```

Prisma will:
- connect to the local Docker Postgres instance
- apply the existing migration chain
- generate the Prisma client

## 5. Seed lookup data

```bash
npm run db:seed
```

Seed inserts:
- core roles
- client catalog
- departments
- locations
- vendor seed for `ZEN`
- bootstrap user `admin@itam.local`

## 6. Inspect data

```bash
npm run db:studio
```

## 7. Current migration chain

- `20260506_backend_foundation`
- `20260506215512_database_layer_refresh`

## 8. Notes

- The requested business tables are implemented in Prisma with snake_case database mappings.
- `asset_sales` stores both `SALE` and `SCRAP` records via `DispositionType`.
- `assets.accessories` remains for import compatibility while `asset_accessories` supports normalized tracking.
- `assets` retains compatibility columns while `asset_specifications` provides a normalized extension table.

## 9. Troubleshooting

### Port conflict

If `55432` is already in use:

1. Change `POSTGRES_PORT` in `.env`
2. Update `DATABASE_URL`
3. Update `SHADOW_DATABASE_URL`
4. Re-run `npm run db:up`

### Reset local database

For a clean local rebuild:

```bash
npx prisma migrate reset
```

Use this only for local development data.
