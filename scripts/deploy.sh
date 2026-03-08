#!/usr/bin/env bash
set -euo pipefail

# === Configuration ===
APP_DIR="/opt/finsight"
REPO_URL="${1:-}"

echo "=== FinSight Deployment Script ==="
echo "Target: $APP_DIR"

# --- System dependencies ---
echo "[1/7] Installing system dependencies..."
sudo apt update -qq
sudo apt install -y -qq python3.10 python3.10-venv python3.10-dev git curl
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - > /dev/null 2>&1
    sudo apt install -y -qq nodejs
fi
if ! command -v pnpm &> /dev/null; then
    npm install -g pnpm > /dev/null 2>&1
fi

# --- Clone/Pull ---
echo "[2/7] Setting up repository..."
if [ -d "$APP_DIR/.git" ]; then
    cd "$APP_DIR" && git pull
elif [ -n "$REPO_URL" ]; then
    sudo mkdir -p "$APP_DIR"
    sudo chown "$USER:$USER" "$APP_DIR"
    git clone "$REPO_URL" "$APP_DIR"
else
    echo "ERROR: No repo found at $APP_DIR and no REPO_URL provided."
    echo "Usage: ./deploy.sh <git-repo-url>"
    exit 1
fi
cd "$APP_DIR"

# --- Check .env ---
echo "[3/7] Checking environment..."
if [ ! -f .env ]; then
    echo "ERROR: .env file not found at $APP_DIR/.env"
    echo "Create it from .env.example and add your API keys:"
    echo "  cp .env.example .env && nano .env"
    exit 1
fi

# --- Backend ---
echo "[4/7] Setting up backend..."
cd "$APP_DIR/backend"
python3.10 -m venv .venv
.venv/bin/pip install --upgrade pip -q
.venv/bin/pip install -r requirements.txt -q
echo "     Backend dependencies installed."

# --- Frontend ---
echo "[5/7] Building frontend..."
cd "$APP_DIR/frontend"
pnpm install --frozen-lockfile
NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:8000}" pnpm build
echo "     Frontend built."

# --- Data directory ---
echo "[6/7] Ensuring data directories..."
mkdir -p "$APP_DIR/data/pdfs" "$APP_DIR/data/chroma" "$APP_DIR/data/parsed" "$APP_DIR/data/cache"

# --- Permissions ---
echo "[7/7] Setting permissions..."
sudo chown -R www-data:www-data "$APP_DIR/data"

echo ""
echo "=== Deployment complete ==="
echo ""
echo "Next steps:"
echo "  1. Place PDF files in $APP_DIR/data/pdfs/"
echo "  2. Copy systemd service files:"
echo "     sudo cp $APP_DIR/scripts/finsight-backend.service /etc/systemd/system/"
echo "     sudo cp $APP_DIR/scripts/finsight-frontend.service /etc/systemd/system/"
echo "  3. Start services:"
echo "     sudo systemctl daemon-reload"
echo "     sudo systemctl enable --now finsight-backend finsight-frontend"
