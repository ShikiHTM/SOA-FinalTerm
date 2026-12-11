# LMS Assessment & Grading Platform

A microservices-based Learning Management System (LMS) for learning groups, exam authoring (JSON & PDF), scheduled contests, automated/manual grading, and in-app notifications.

For system design and API details, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/PUBLIC_ENDPOINTS.md](docs/PUBLIC_ENDPOINTS.md).

---

## Quick Start (Docker Compose)

The fastest way to run the entire platform is with **Docker** — no local Node.js, Go, PostgreSQL, or Kafka setup required.

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2
- [Git](https://git-scm.com/)

### 1. Clone and configure environment

```bash
git clone <repository-url>
cd soa-finalterm
cp .env.example .env
```

> **Windows (PowerShell):**
> ```powershell
> Copy-Item .env.example .env
> ```

The defaults in `.env.example` work out of the box for local development.
To enable the asynchronous Kafka grading and notification pipeline, update `.env`:

```env
KAFKA_ENABLED="true"
```

### 2. Start the platform

Start the full local stack (frontend, API gateway, all backend services, databases, Kafka, Swagger UI, Prometheus, and Grafana — skipping the optional Cloudflare Tunnel):

```bash
docker compose up -d --build frontend swagger_ui grafana
```

Or start **only the application** (without Swagger UI and monitoring):

```bash
docker compose up -d --build frontend
```

> First build takes a few minutes while Docker builds the Node.js and Go service images. Subsequent starts are fast.

### 3. Verify and open

Wait for the containers to become ready (`docker compose ps`), then open:

| Service | URL | Notes |
| --- | --- | --- |
| **Web App (Frontend)** | http://localhost:5173 | Main user interface |
| **API Gateway** | http://localhost:3000 | Health check: `GET /health` |
| **Swagger UI** | http://localhost:8080 | Interactive OpenAPI specs for all services |
| **Prometheus** | http://localhost:9090 | Metrics scraping & alerts |
| **Grafana** | http://localhost:3001 | Default login: `admin` / `admin` |

Quick health check:

```bash
curl http://localhost:3000/health
```

### Stop or reset

```bash
# Stop all containers (keeps database data)
docker compose down

# Stop all containers and wipe database/monitoring volumes
docker compose down -v
```

---

## Optional Integrations

Core features (email/password auth, groups, JSON assessments, contests, submissions, and notifications) work without extra configuration. Configure the variables below in `.env` only if you need these features:

| Feature | `.env` Variables | Notes |
| --- | --- | --- |
| **Async Kafka Pipeline** | `KAFKA_ENABLED="true"` | Enables event-driven submission grading and notifications via the bundled Kafka container |
| **PDF Assessments (S3)** | `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | For S3-compatible storage (e.g., MinIO), also set `S3_ENDPOINT`, `S3_PUBLIC_ENDPOINT`, and `S3_FORCE_PATH_STYLE="true"` |
| **Google / GitHub OAuth2** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Register callback URLs: `http://localhost:5173/auth/callback/google` and `http://localhost:5173/auth/callback/github`. Rebuild `frontend` after changing client IDs |
| **Cloudflare Tunnel** | `CLOUDFLARE_TUNNEL_TOKEN` | Start with `docker compose up -d tunnel` once a valid token is set |

---

## Local Development (Nx Monorepo)

Use this workflow when actively developing services with hot reload.

### Prerequisites

- **Node.js** `24+` (or `22+`)
- **pnpm** `10.18+` (`corepack enable` or `npm i -g pnpm@10.18.0`)
- **Go** `1.26+` (only required to run/test `submission-service` locally)
- **Docker** (for PostgreSQL databases and Kafka)

### 1. Install workspace dependencies

```bash
pnpm install
```

### 2. Run backing infrastructure (or backend stack)

**Option A — Frontend development against Dockerized backend (fastest for UI work):**

```bash
docker compose up -d --build api_gateway
pnpm nx serve frontend
```

**Option B — Run backend services locally against Dockerized databases & Kafka:**

```bash
# Start PostgreSQL instances and Kafka only
docker compose up -d \
  user_pgsql_db group_pgsql_db assessment_pgsql_db \
  contest_pgsql_db submission_pgsql_db notification_pgsql_db kafka
```

Then copy `.env.example` to `.env` inside the service you want to run (matching the host DB ports in the table below) and start it with Nx:

```bash
pnpm nx serve api-gateway
pnpm nx serve user-service
pnpm nx serve group-service
pnpm nx serve assessment-service
pnpm nx serve contest-service
pnpm nx serve submission-service
pnpm nx serve notification-service
pnpm nx serve frontend
```

### Common Nx Commands

Run all commands from the repository root:

```bash
# Run a target on a single service
pnpm nx <serve|build|lint|typecheck|test> <service-name>

# Inspect all inferred targets for a service
pnpm nx show project <service-name>

# Run checks across all services
pnpm nx run-many -t lint typecheck test build

# Run checks only on services changed in your git branch
pnpm nx affected -t lint typecheck test build

# View the workspace dependency graph
pnpm nx graph
```

---

## Services & Ports

| Application | Stack | Service Port | Postgres Host Port | Path |
| --- | --- | --- | --- | --- |
| `frontend` | React, Vite, TypeScript | `5173` (`FRONTEND_PORT`) | — | [`applications/frontend`](applications/frontend) |
| `api-gateway` | Node.js, Hono, TypeScript | `3000` | — | [`applications/api-gateway`](applications/api-gateway) |
| `user-service` | Node.js, Hono, TypeScript | `3031` | `5001` | [`applications/user-service`](applications/user-service) |
| `group-service` | Node.js, Hono, TypeScript | `8002` | `5002` | [`applications/group-service`](applications/group-service) |
| `assessment-service` | Node.js, Hono, TypeScript | `8003` | `5003` | [`applications/assessment-service`](applications/assessment-service) |
| `contest-service` | Node.js, Hono, TypeScript | `8004` | `5004` | [`applications/contest-service`](applications/contest-service) |
| `submission-service` | Go, Gin, GORM, Kafka | `8005` | `5005` | [`applications/submission-service`](applications/submission-service) |
| `notification-service` | Node.js, TypeScript, Kafka | `3037` | internal (`5432`) | [`applications/notification-service`](applications/notification-service) |

---

## Troubleshooting

- **Port already in use:** Override `FRONTEND_PORT`, `PROMETHEUS_PORT`, or `GRAFANA_PORT` in `.env`, or stop conflicting local processes using ports `3000`, `5173`, `8080`, or `5001`–`5005`.
- **Service fails to start or connect:** Check logs with `docker compose logs -f <service_name>` (e.g., `docker compose logs -f api_gateway`).
- **Frontend OAuth/API env changes not taking effect:** Rebuild the frontend container (`docker compose up -d --build frontend`).
- **Corrupted local database state:** Reset all volumes cleanly with `docker compose down -v && docker compose up -d --build frontend swagger_ui grafana`.
