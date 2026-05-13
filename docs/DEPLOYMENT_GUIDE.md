# DEPLOYMENT GUIDE - ITAM Studio

This guide outlines the standard operating procedures for setting up ITAM Studio locally, deploying it to a production VPS environment, and maintaining operations.

---

## 1. Local Development Setup

For local UI/UX or backend development without Docker containers.

**Prerequisites:** Node.js 20+, PostgreSQL server running locally or via Docker.

```bash
# 1. Install dependencies
npm install

# 2. Setup environment variables (copy .env.example)
cp .env.example .env

# 3. Apply database migrations
npx prisma migrate dev

# 4. (Optional) Seed the database with demo users and clients
npm run seed

# 5. Start the development server
npm run dev
```
*Access the application at `http://localhost:3000`*

---

## 2. Docker Local Setup

For local testing matching production architecture, or if you prefer not to install PostgreSQL directly.

```bash
# Spin up the PostgreSQL database only
docker compose up -d postgres

# Then run migrations against the local docker DB
npx prisma migrate dev

# OR Spin up the entire stack locally (App + DB)
docker compose up -d
```

---

## 3. Production Deployment Architecture

The production architecture consists of a single VPS running Docker containers behind an NGINX reverse proxy.

| Component | Technology | Purpose |
|---|---|---|
| **Reverse Proxy** | NGINX | Handles HTTPS, SSL termination, and proxies to the Node.js container |
| **SSL/TLS** | Let's Encrypt (Certbot) | Automated certificate provisioning |
| **Application** | Next.js (Standalone) | Handles API routing, React Server Components, and UI |
| **Database** | PostgreSQL 15+ | Relational data persistence |
| **ORM** | Prisma | Database migrations and queries |

---

## 4. VPS Deployment Steps

Assumes a clean Ubuntu/Debian server.

```bash
# 1. Update packages and install Docker & Git
sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose git nginx certbot python3-certbot-nginx

# 2. Clone the repository
git clone <repository_url> /opt/laptop-asset-management
cd /opt/laptop-asset-management

# 3. Create production environment variables
cp .env.example .env.production
nano .env.production # Add your real secrets here

# 4. Build and start the production stack
docker-compose -f docker-compose.prod.yml up -d --build

# 5. Apply migrations to the production database
docker-compose -f docker-compose.prod.yml exec app npx prisma migrate deploy
```

---

## 5. Environment Variable Setup

Your `.env.production` must contain the following variables:

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string pointing to the db container | `postgresql://user:pass@postgres:5432/itam?schema=public` |
| `NEXTAUTH_URL` | Public URL of the application | `https://itam.yourcompany.com` |
| `NEXTAUTH_SECRET` | 32+ char random string for session encryption | `openssl rand -base64 32` |
| `SMTP_*` | (Phase 2) SMTP credentials for email delivery | `smtp.resend.com` |

---

## 6. PostgreSQL Setup

When using the provided `docker-compose.prod.yml`, PostgreSQL is provisioned automatically with a persistent volume. 

- **Volume Mount:** Database data is stored securely in a docker volume to survive container restarts.
- **Internal Network:** The database container is only accessible from within the Docker network; it does not expose port `5432` to the public internet.

---

## 7. NGINX Reverse Proxy Setup

Create an NGINX configuration block to proxy web traffic to the Docker application.

**File:** `/etc/nginx/sites-available/itam`

```nginx
server {
    listen 80;
    server_name itam.yourcompany.com;

    location / {
        proxy_pass http://localhost:3000; # Points to the exposed port of the app container
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_addrs;
    }
}
```

```bash
# Enable the site and restart NGINX
sudo ln -s /etc/nginx/sites-available/itam /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 8. SSL Setup with Let's Encrypt

Ensure your DNS A-record points to the VPS IP, then run:

```bash
sudo certbot --nginx -d itam.yourcompany.com
```
*Certbot will automatically modify your NGINX configuration to handle port 443 and setup an auto-renewal cron job.*

---

## 9. Backup Process

To safely backup the database, run `pg_dump` against the container or execute the provided PowerShell script if running on Windows.

**Linux/VPS Backup:**
```bash
# Dump the database from the postgres container
docker exec -t itam_postgres_1 pg_dump -U postgres -d itam -F c > /backups/itam_backup_$(date +%F).dump
```

**Windows Backup Script:**
```powershell
.\scripts\backup-db.ps1 -DatabaseUrl $env:DATABASE_URL -OutputPath .\backups\itam-manual.sql
```

---

## 10. Restore Process

To restore the database from a backup file:

**Linux/VPS Restore:**
```bash
# Drop connections and restore
docker exec -i itam_postgres_1 pg_restore -U postgres -d itam --clean < /backups/itam_backup_2026-05-08.dump
```

**Windows Restore:**
```powershell
psql $env:DATABASE_URL -f .\backups\itam-manual.sql
```

---

## 11. Docker Update/Redeploy Process

When new code is merged and pushed to the server, follow these steps to update with minimal downtime.

```bash
cd /opt/laptop-asset-management

# 1. Pull the latest code
git pull origin main

# 2. Rebuild the application image and recreate containers
docker-compose -f docker-compose.prod.yml up -d --build

# 3. Apply any pending database migrations
docker-compose -f docker-compose.prod.yml exec app npx prisma migrate deploy
```

---

## 12. Health Endpoint Usage

ITAM Studio provides a built-in health check to verify container and database connectivity.

```bash
curl -I http://localhost:3000/api/health
```

| HTTP Status | Meaning | Action |
|---|---|---|
| `200 OK` | App is running, DB is reachable | None required |
| `503 Service Unavailable` | App is running, DB is unreachable | Check postgres container logs |
| `Connection Refused` | App container is down | Check app container logs |

---

## 13. Initial Admin Bootstrap

Upon a completely fresh deployment, the system needs an initial `SUPER_ADMIN` to configure clients and employees.

```bash
# Run the seed script inside the production container
docker-compose -f docker-compose.prod.yml exec app npx prisma db seed
```
This provisions the default bootstrap admin:
- **Email:** `admin@itam.local`
- **Password:** `Admin@12345`

*Action Required: Log in immediately, change this password, and begin provisioning standard IT Administrators.*

---

## 14. Common Troubleshooting Steps

| Issue | Diagnosis Command | Resolution |
|---|---|---|
| **502 Bad Gateway** | `docker ps` | NGINX cannot reach the app container. Ensure the app container is running on port 3000. |
| **Database Connection Errors** | `docker logs <app_container>` | Ensure `DATABASE_URL` in `.env.production` points to `postgres` (the compose hostname) and not `localhost`. |
| **Migrations Failing** | `docker-compose exec app npx prisma migrate status` | If schemas drift, restore from backup or manually resolve migration conflicts. |
| **Login Redirect Loops** | `cat .env.production` | Ensure `NEXTAUTH_URL` exactly matches the public domain (including `https://`). |
| **Docker Build Out of Memory** | `dmesg | tail` | Next.js builds are memory intensive. Add swap space to the VPS. |

---

## 15. Recommended Production Sizing

| Scale | CPU | RAM | Storage | Notes |
|---|---|---|---|---|
| **Small (1-2 Clients, <500 Assets)** | 2 vCPUs | 2 GB | 25 GB SSD | Minimum required for `next build` memory spikes. Requires 2GB Swap. |
| **Medium (3-10 Clients, <5k Assets)** | 4 vCPUs | 4 GB | 50 GB SSD | Recommended standard size. |
| **Enterprise (>10k Assets)** | 8 vCPUs | 8+ GB | 100+ GB SSD | Move PostgreSQL to managed PaaS database (AWS RDS, Azure, etc.) |
