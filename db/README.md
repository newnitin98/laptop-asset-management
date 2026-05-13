# Database Workspace

This folder documents the local database runtime used by the project.

## Runtime

- PostgreSQL 15
- Docker Desktop
- Prisma ORM

## Default local port

- `55432`

The higher default port avoids collisions with machines that already have Postgres bound to `5432` or `5433`.

## Primary files

- [docker-compose.yml](</D:/Automation tool/laptop-asset-management/docker-compose.yml>)
- [schema.prisma](</D:/Automation tool/laptop-asset-management/prisma/schema.prisma>)
- [seed.ts](</D:/Automation tool/laptop-asset-management/prisma/seed.ts>)
- [DB_SETUP.md](</D:/Automation tool/laptop-asset-management/docs/DB_SETUP.md>)

## NPM scripts

- `npm run db:up`
- `npm run db:migrate`
- `npm run db:seed`
- `npm run db:studio`
