# AWS Demo Deployment - ITAM Studio

## Purpose

This guide is for a management demo or internal pilot on a single Ubuntu EC2 instance. It is intentionally optimized for quick setup, not for hardened enterprise production.

## Recommended EC2 Setup

- Instance type: `t3.medium`
- OS: `Ubuntu Server 22.04 LTS`
- Root volume: `20 GB` minimum

Smaller instances may work, but `t3.medium` is a safer baseline for Docker, PostgreSQL, and the Next.js app together.

## Security Group

Open these inbound ports:

- `22` for SSH
- `3000` for the demo app

Optional:

- use a tighter source CIDR than `0.0.0.0/0` whenever possible

## Upload the Project to EC2

Recommended:

```bash
git clone <repo>
cd laptop-asset-management
```

If you are not using Git on the server, upload the project folder with SCP, SFTP, or your preferred transfer method and then `cd` into the repo root.

## Run the Installer

```bash
chmod +x scripts/install-demo.sh
sudo ./scripts/install-demo.sh
```

Optional overrides:

```bash
sudo APP_PORT=3000 POSTGRES_DB=itam NEXTAUTH_URL=http://<public-ip>:3000 ./scripts/install-demo.sh
```

What the installer does:

1. checks that the machine is Ubuntu
2. installs Docker if missing
3. installs Docker Compose plugin if missing
4. generates `.env.demo`
5. generates `NEXTAUTH_SECRET`
6. detects the server public IP when possible and builds `NEXTAUTH_URL`
7. starts PostgreSQL
8. builds the app container
9. runs Prisma migrations
10. runs demo seed data
11. starts the app
12. verifies `GET /api/health`
13. prints the final URL and login credentials

## Access the Application

Default URL pattern:

```text
http://<ec2-public-ip>:3000
```

Health check:

```text
http://<ec2-public-ip>:3000/api/health
```

## Demo Credentials

Primary admin:

- `admin@itam.local` / `Admin@12345`

Demo users:

- `aisha.patel@itam.local` / `Demo@12345`
- `rohan.mehta@itam.local` / `Demo@12345`
- `priya.sharma@itam.local` / `Demo@12345`
- `kavya.iyer@itam.local` / `Demo@12345`
- `neha.gupta@itam.local` / `Demo@12345`
- `arjun.verma@itam.local` / `Demo@12345`

## Start and Stop the Demo

Start:

```bash
docker compose --env-file .env.demo -f docker-compose.prod.yml up -d
```

Stop:

```bash
docker compose --env-file .env.demo -f docker-compose.prod.yml down
```

Restart just the app:

```bash
docker compose --env-file .env.demo -f docker-compose.prod.yml up -d app
```

## Reset Demo Data

To clear operational data and rebuild the demo dataset:

```bash
chmod +x scripts/reseed-demo.sh
./scripts/reseed-demo.sh
```

This keeps the login users usable and restores the seeded demo records.

## Remove the Demo Environment

Stop and clean up containers:

```bash
chmod +x scripts/uninstall-demo.sh
./scripts/uninstall-demo.sh
```

The script:

- stops containers
- optionally removes PostgreSQL volumes after confirmation
- preserves code by default
- only deletes project files if you run it with `--delete-code` and confirm again

## Troubleshooting

### The installer prints a URL with the wrong IP

Re-run with an explicit base URL:

```bash
sudo NEXTAUTH_URL=http://<public-ip>:3000 ./scripts/install-demo.sh
```

### `/api/health` fails

Check container status:

```bash
docker compose --env-file .env.demo -f docker-compose.prod.yml ps
docker compose --env-file .env.demo -f docker-compose.prod.yml logs postgres
docker compose --env-file .env.demo -f docker-compose.prod.yml logs app
```

### Login page loads but sign-in fails

Check seed output and app logs:

```bash
docker compose --env-file .env.demo -f docker-compose.prod.yml logs app
```

If needed, reseed:

```bash
./scripts/reseed-demo.sh
```

### Port 3000 is blocked

- update the EC2 security group to allow inbound `3000`
- if you must use another port, set `APP_PORT` before install and use the matching URL

Example:

```bash
sudo APP_PORT=8080 NEXTAUTH_URL=http://<public-ip>:8080 ./scripts/install-demo.sh
```

### Docker was installed but `docker compose` is missing

Re-run the installer. It installs the Docker Compose plugin when needed.
