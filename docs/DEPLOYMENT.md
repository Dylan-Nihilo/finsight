# FinSight Deployment Guide

> Target: Ubuntu 22.04 LTS cloud server
> Audience: AI Agent (automated deployment)
> Last updated: 2026-03-08

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Deployment Options](#deployment-options)
   - [Option A: Direct Deploy (systemd)](#option-a-direct-deploy-systemd)
   - [Option B: Docker Compose](#option-b-docker-compose)
   - [Option C: Docker + Nginx Reverse Proxy (Production)](#option-c-docker--nginx-reverse-proxy-production)
4. [Environment Variables](#environment-variables)
5. [Data Persistence](#data-persistence)
6. [Scripts Reference](#scripts-reference)
7. [Troubleshooting](#troubleshooting)
8. [Health Checks & Monitoring](#health-checks--monitoring)

---

## Architecture Overview

```
                    ┌──────────────────────────────────────────┐
                    │              Ubuntu 22.04                 │
                    │                                          │
  User ──HTTPS──▶  │  Nginx (:443/:80)                        │
                    │    ├── / ──────▶ Next.js (:3000)         │
                    │    └── /api ───▶ FastAPI (:8000)         │
                    │         /health                          │
                    │                                          │
                    │  Data:                                   │
                    │    /opt/finsight/data/pdfs/    (input)   │
                    │    /opt/finsight/data/chroma/  (vectorDB)│
                    │    /opt/finsight/data/parsed/  (cache)   │
                    └──────────────────────────────────────────┘
```

**Stack:**
- Backend: Python 3.10+, FastAPI, ChromaDB, OpenAI-compatible LLM API
- Frontend: Node.js 20+, Next.js 16, React 19, pnpm
- Vector DB: ChromaDB (file-based SQLite, no external DB needed)
- LLM: External API (gpt-5 via OpenAI-compatible endpoint)
- Embeddings: External API (text-embedding-3-large)

---

## Prerequisites

```bash
# System packages
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl wget build-essential software-properties-common

# Python 3.10+
sudo add-apt-repository ppa:deadsnakes/ppa -y
sudo apt install -y python3.10 python3.10-venv python3.10-dev

# Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# pnpm
npm install -g pnpm

# Nginx (for production)
sudo apt install -y nginx certbot python3-certbot-nginx
```

**Verification:**
```bash
python3.10 --version   # >= 3.10
node --version          # >= 20.x
pnpm --version          # >= 8.x
nginx -v                # installed
```

---

## Environment Variables

Create `/opt/finsight/.env`:

```bash
# === REQUIRED ===
LLM_API_KEY=sk-xxxxxxxxxxxxx
EMBEDDING_API_KEY=sk-xxxxxxxxxxxxx

# === OPTIONAL (with defaults) ===
LLM_BASE_URL=https://api-vip.codex-for.me/v1
EMBEDDING_BASE_URL=https://yunwu.ai/v1
EMBEDDING_MODEL=text-embedding-3-large

# === FRONTEND ===
# For direct deploy: use localhost
# For Docker/Nginx: use public domain
NEXT_PUBLIC_API_URL=http://localhost:8000
```

**Security notes:**
- Never commit `.env` to git
- Restrict file permissions: `chmod 600 /opt/finsight/.env`
- API keys are used for: LLM inference (chat), embedding generation (document indexing)

---

## Data Persistence

**Critical directories that MUST persist across deployments:**

| Path | Purpose | Recreatable? |
|------|---------|--------------|
| `data/pdfs/` | Source PDF files | NO - user uploads |
| `data/chroma/` | Vector database (ChromaDB SQLite + HNSW indices) | YES - rebuilt from PDFs on startup if empty |
| `data/parsed/` | Parsed document metadata cache | YES - rebuilt from PDFs |
| `data/cache/` | General cache | YES - can be deleted safely |

**Backup strategy:**
```bash
# Backup everything (recommended)
tar -czf finsight-data-$(date +%Y%m%d).tar.gz /opt/finsight/data/

# Minimal backup (just source files)
tar -czf finsight-pdfs-$(date +%Y%m%d).tar.gz /opt/finsight/data/pdfs/
```

**To force re-index:** Delete `data/chroma/` and `data/parsed/`, restart backend.

---

## Deployment Options

### Option A: Direct Deploy (systemd)

Best for: Simple single-server deployment, easy debugging.

#### Step 1: Clone and setup

```bash
# Create app directory
sudo mkdir -p /opt/finsight
sudo chown $USER:$USER /opt/finsight
cd /opt/finsight

# Clone repo
git clone <repo-url> .

# Copy environment file
cp .env.example .env
# EDIT .env with actual API keys
nano .env
```

#### Step 2: Backend setup

```bash
cd /opt/finsight/backend
python3.10 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
```

#### Step 3: Frontend setup

```bash
cd /opt/finsight/frontend
pnpm install
NEXT_PUBLIC_API_URL=http://localhost:8000 pnpm build
```

#### Step 4: Upload PDFs

```bash
mkdir -p /opt/finsight/data/pdfs
# Copy your PDF files to data/pdfs/
# scp user@local:~/reports/*.pdf /opt/finsight/data/pdfs/
```

#### Step 5: Create systemd services

**Backend service:** `/etc/systemd/system/finsight-backend.service`

```ini
[Unit]
Description=FinSight Backend (FastAPI)
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/opt/finsight/backend
EnvironmentFile=/opt/finsight/.env
ExecStart=/opt/finsight/backend/.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

**Frontend service:** `/etc/systemd/system/finsight-frontend.service`

```ini
[Unit]
Description=FinSight Frontend (Next.js)
After=finsight-backend.service
Requires=finsight-backend.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/opt/finsight/frontend
Environment=NODE_ENV=production
Environment=PORT=3000
ExecStart=/usr/bin/node /opt/finsight/frontend/.next/standalone/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

> Note: For Next.js standalone mode, add `output: "standalone"` to `next.config.ts` before building.

**Alternative frontend ExecStart (without standalone):**
```ini
ExecStart=/usr/bin/npx --prefix /opt/finsight/frontend next start --port 3000
```

#### Step 6: Fix permissions and start

```bash
sudo chown -R www-data:www-data /opt/finsight/data
sudo systemctl daemon-reload
sudo systemctl enable finsight-backend finsight-frontend
sudo systemctl start finsight-backend
# Wait for backend to finish indexing before starting frontend
sleep 30
sudo systemctl start finsight-frontend
```

#### Step 7: Verify

```bash
curl http://localhost:8000/health
# {"status":"ok"}

curl -s http://localhost:3000 | head -5
# <!DOCTYPE html>...
```

---

### Option B: Docker Compose

Best for: Reproducible environments, easy scaling.

#### Step 1: Install Docker

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# Log out and back in
sudo apt install -y docker-compose-plugin
```

#### Step 2: Create Docker files

**`/opt/finsight/backend/Dockerfile`**

```dockerfile
FROM python:3.10-slim

WORKDIR /app

# Install system deps for PyMuPDF
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/

EXPOSE 8000

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**`/opt/finsight/frontend/Dockerfile`**

```dockerfile
FROM node:20-slim AS builder

WORKDIR /app

RUN npm install -g pnpm

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .

ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN pnpm build

FROM node:20-slim AS runner

WORKDIR /app

RUN npm install -g pnpm

COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
COPY --from=builder /app/public ./public

ENV NODE_ENV=production
EXPOSE 3000

CMD ["pnpm", "start"]
```

**`/opt/finsight/docker-compose.yml`**

```yaml
services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    env_file: .env
    volumes:
      - ./data:/app/../data   # Mount data at project root level
    working_dir: /app
    restart: always
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 10s
      timeout: 5s
      retries: 5

  frontend:
    build:
      context: ./frontend
      args:
        NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-http://localhost:8000}
    ports:
      - "3000:3000"
    depends_on:
      backend:
        condition: service_healthy
    restart: always
```

#### Step 3: Deploy

```bash
cd /opt/finsight

# Create .env
cp .env.example .env
nano .env  # Add real API keys

# Set frontend API URL for production
echo "NEXT_PUBLIC_API_URL=http://YOUR_SERVER_IP:8000" >> .env

# Build and start
docker compose up -d --build

# Check logs
docker compose logs -f backend   # Watch indexing progress
docker compose logs -f frontend

# Verify
curl http://localhost:8000/health
curl http://localhost:3000
```

#### Docker volume note

The backend config resolves data paths relative to `PROJECT_ROOT` (3 levels up from `config.py`). In Docker, ensure the volume mount places `data/` at the correct relative path. If paths break, override via environment variables or modify `config.py`:

```python
# In config.py, add Docker-friendly overrides:
chroma_persist_dir: str = os.getenv("CHROMA_DIR", str(PROJECT_ROOT / "data" / "chroma"))
pdf_dir: str = os.getenv("PDF_DIR", str(PROJECT_ROOT / "data" / "pdfs"))
```

---

### Option C: Docker + Nginx Reverse Proxy (Production)

Best for: Production with HTTPS, custom domain, security hardening.

#### Everything from Option B, plus:

#### Step 1: Update CORS in backend

Edit `backend/app/main.py`:

```python
import os

ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

Add to `.env`:
```bash
CORS_ORIGINS=https://finsight.yourdomain.com,http://localhost:3000
NEXT_PUBLIC_API_URL=https://finsight.yourdomain.com
```

#### Step 2: Update docker-compose.yml

```yaml
services:
  backend:
    build: ./backend
    expose:
      - "8000"    # Internal only, not published
    env_file: .env
    volumes:
      - ./data:/app/../data
    restart: always
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 10s
      timeout: 5s
      retries: 5

  frontend:
    build:
      context: ./frontend
      args:
        NEXT_PUBLIC_API_URL: https://finsight.yourdomain.com
    expose:
      - "3000"    # Internal only
    depends_on:
      backend:
        condition: service_healthy
    restart: always
```

#### Step 3: Nginx config

**`/etc/nginx/sites-available/finsight`**

```nginx
server {
    listen 80;
    server_name finsight.yourdomain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name finsight.yourdomain.com;

    # SSL (managed by certbot)
    ssl_certificate /etc/letsencrypt/live/finsight.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/finsight.yourdomain.com/privkey.pem;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";

    # Frontend
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Backend API
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SSE support (streaming)
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 300s;
    }

    # Health endpoint
    location /health {
        proxy_pass http://127.0.0.1:8000;
    }

    # File upload limit (for future PDF upload feature)
    client_max_body_size 50M;
}
```

#### Step 4: Enable and get SSL

```bash
sudo ln -s /etc/nginx/sites-available/finsight /etc/nginx/sites-enabled/
sudo nginx -t
sudo certbot --nginx -d finsight.yourdomain.com
sudo systemctl reload nginx
```

---

## Scripts Reference

### deploy.sh — One-click deployment script

```bash
#!/usr/bin/env bash
set -euo pipefail

# === Configuration ===
APP_DIR="/opt/finsight"
REPO_URL="${1:-}"   # Pass repo URL as first argument

echo "=== FinSight Deployment Script ==="
echo "Target: $APP_DIR"

# --- System dependencies ---
echo "[1/7] Installing system dependencies..."
sudo apt update -qq
sudo apt install -y -qq python3.10 python3.10-venv python3.10-dev git curl
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - > /dev/null 2>&1
sudo apt install -y -qq nodejs
npm install -g pnpm > /dev/null 2>&1

# --- Clone/Pull ---
echo "[2/7] Setting up repository..."
if [ -d "$APP_DIR/.git" ]; then
    cd "$APP_DIR" && git pull
else
    sudo mkdir -p "$APP_DIR"
    sudo chown "$USER:$USER" "$APP_DIR"
    git clone "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"

# --- Check .env ---
echo "[3/7] Checking environment..."
if [ ! -f .env ]; then
    echo "ERROR: .env file not found at $APP_DIR/.env"
    echo "Create it from .env.example and add your API keys."
    exit 1
fi

# --- Backend ---
echo "[4/7] Setting up backend..."
cd "$APP_DIR/backend"
python3.10 -m venv .venv
.venv/bin/pip install --upgrade pip -q
.venv/bin/pip install -r requirements.txt -q

# --- Frontend ---
echo "[5/7] Building frontend..."
cd "$APP_DIR/frontend"
pnpm install --frozen-lockfile
NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:8000}" pnpm build

# --- Data directory ---
echo "[6/7] Ensuring data directories..."
mkdir -p "$APP_DIR/data/pdfs" "$APP_DIR/data/chroma" "$APP_DIR/data/parsed"

# --- Permissions ---
echo "[7/7] Setting permissions..."
sudo chown -R www-data:www-data "$APP_DIR/data"

echo ""
echo "=== Deployment complete ==="
echo "Next steps:"
echo "  1. Place PDF files in $APP_DIR/data/pdfs/"
echo "  2. Install systemd services (see DEPLOYMENT.md)"
echo "  3. sudo systemctl start finsight-backend finsight-frontend"
```

### update.sh — Zero-downtime update

```bash
#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/finsight"
cd "$APP_DIR"

echo "=== FinSight Update ==="

# Pull latest code
echo "[1/4] Pulling latest code..."
git pull

# Update backend deps
echo "[2/4] Updating backend..."
cd "$APP_DIR/backend"
.venv/bin/pip install -r requirements.txt -q

# Rebuild frontend
echo "[3/4] Rebuilding frontend..."
cd "$APP_DIR/frontend"
pnpm install --frozen-lockfile
NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:8000}" pnpm build

# Restart services
echo "[4/4] Restarting services..."
sudo systemctl restart finsight-backend
sleep 10  # Wait for backend to initialize
sudo systemctl restart finsight-frontend

echo "=== Update complete ==="
echo "Backend: $(curl -s http://localhost:8000/health)"
echo "Frontend: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000)"
```

### check.sh — Health check script

```bash
#!/usr/bin/env bash

echo "=== FinSight Health Check ==="

# Backend
BACKEND=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8000/health 2>/dev/null)
if [ "$BACKEND" = "200" ]; then
    echo "[OK] Backend :8000"
    DOCS=$(curl -s http://localhost:8000/api/documents | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null)
    echo "     Documents indexed: $DOCS"
else
    echo "[FAIL] Backend :8000 (HTTP $BACKEND)"
fi

# Frontend
FRONTEND=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000 2>/dev/null)
if [ "$FRONTEND" = "200" ]; then
    echo "[OK] Frontend :3000"
else
    echo "[FAIL] Frontend :3000 (HTTP $FRONTEND)"
fi

# System resources
echo ""
echo "=== System ==="
echo "Disk:   $(df -h /opt/finsight | tail -1 | awk '{print $3"/"$2" ("$5" used)"}')"
echo "Memory: $(free -h | grep Mem | awk '{print $3"/"$2}')"
echo "CPU:    $(uptime | awk -F'load average:' '{print $2}')"

# Services
echo ""
echo "=== Services ==="
systemctl is-active finsight-backend 2>/dev/null && echo "[RUNNING] finsight-backend" || echo "[STOPPED] finsight-backend"
systemctl is-active finsight-frontend 2>/dev/null && echo "[RUNNING] finsight-frontend" || echo "[STOPPED] finsight-frontend"
```

---

## Troubleshooting

### Backend won't start

```bash
# Check logs
sudo journalctl -u finsight-backend -f --no-pager -n 50

# Common issues:

# 1. Missing .env or API keys
cat /opt/finsight/.env   # Verify LLM_API_KEY and EMBEDDING_API_KEY exist

# 2. Python version mismatch
python3.10 --version     # Must be 3.10+

# 3. Port already in use
sudo lsof -ti:8000       # Kill existing process
sudo kill $(sudo lsof -ti:8000)

# 4. Permission denied on data/
sudo chown -R www-data:www-data /opt/finsight/data
ls -la /opt/finsight/data/

# 5. ChromaDB corruption
rm -rf /opt/finsight/data/chroma /opt/finsight/data/parsed
sudo systemctl restart finsight-backend  # Will re-index
```

### Frontend won't start

```bash
# Check logs
sudo journalctl -u finsight-frontend -f --no-pager -n 50

# Common issues:

# 1. Build not run
cd /opt/finsight/frontend && ls .next/   # Should exist

# 2. Wrong API URL baked in
grep -r "NEXT_PUBLIC_API_URL" /opt/finsight/frontend/.next/ | head -3
# If wrong, rebuild:
NEXT_PUBLIC_API_URL=http://YOUR_IP:8000 pnpm build

# 3. Node version
node --version  # Must be 20+

# 4. Port conflict
sudo lsof -ti:3000
```

### Streaming not working (SSE)

```bash
# Test SSE directly
curl -N -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"question":"测试"}'

# If through Nginx, check buffering is off:
# In nginx config, location /api/ must have:
#   proxy_buffering off;
#   proxy_cache off;
```

### PDF indexing takes too long

```bash
# Check progress
sudo journalctl -u finsight-backend -f | grep "startup"

# Expected output:
# [startup] Vector store empty, processing PDFs...
# [startup] Processing: 山东黄金2024年度报告.pdf
# [startup]   -> 704 chunks from 280 pages
# [startup] Processing: 科大讯飞2024年度报告.pdf
# [startup]   -> 704 chunks from 250 pages
# [startup] RAG service ready.

# Indexing time depends on:
# - PDF size (200+ page PDFs take 2-5 minutes each)
# - Embedding API latency
# - Server CPU (text extraction is CPU-bound)
```

### Docker-specific issues

```bash
# View logs
docker compose logs -f backend
docker compose logs -f frontend

# Data path issues — verify mount
docker compose exec backend ls -la /app/../data/pdfs/

# Rebuild from scratch
docker compose down
docker compose build --no-cache
docker compose up -d

# Enter container for debugging
docker compose exec backend bash
docker compose exec frontend sh
```

---

## Health Checks & Monitoring

### Endpoints

| Endpoint | Method | Expected | Purpose |
|----------|--------|----------|---------|
| `/health` | GET | `{"status":"ok"}` | Backend alive |
| `/api/documents` | GET | `[...]` array | Documents loaded |
| `/` | GET | HTML 200 | Frontend alive |

### Simple uptime monitor (cron)

```bash
# Add to crontab: crontab -e
*/5 * * * * /opt/finsight/scripts/check.sh >> /var/log/finsight-health.log 2>&1
```

### Auto-restart on failure

Already handled by systemd (`Restart=always`) and Docker (`restart: always`).

---

## Quick Reference

| Action | Command |
|--------|---------|
| Start all | `sudo systemctl start finsight-backend finsight-frontend` |
| Stop all | `sudo systemctl stop finsight-frontend finsight-backend` |
| Restart backend | `sudo systemctl restart finsight-backend` |
| View backend logs | `sudo journalctl -u finsight-backend -f` |
| View frontend logs | `sudo journalctl -u finsight-frontend -f` |
| Re-index documents | `rm -rf /opt/finsight/data/chroma && sudo systemctl restart finsight-backend` |
| Add new PDF | Copy to `data/pdfs/`, then re-index |
| Docker start | `cd /opt/finsight && docker compose up -d` |
| Docker logs | `docker compose logs -f` |
| Docker rebuild | `docker compose up -d --build` |
