#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/finsight"
cd "$APP_DIR"

echo "=== FinSight Update ==="

echo "[1/4] Pulling latest code..."
git pull

echo "[2/4] Updating backend..."
cd "$APP_DIR/backend"
.venv/bin/pip install -r requirements.txt -q

echo "[3/4] Rebuilding frontend..."
cd "$APP_DIR/frontend"
pnpm install --frozen-lockfile
NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:8000}" pnpm build

echo "[4/4] Restarting services..."
sudo systemctl restart finsight-backend
echo "     Waiting for backend to initialize..."
for i in $(seq 1 30); do
    if curl -sf http://localhost:8000/health > /dev/null 2>&1; then
        echo "     Backend ready."
        break
    fi
    sleep 2
done
sudo systemctl restart finsight-frontend

echo ""
echo "=== Update complete ==="
echo "Backend:  $(curl -s http://localhost:8000/health 2>/dev/null || echo 'UNREACHABLE')"
echo "Frontend: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000 2>/dev/null || echo 'UNREACHABLE')"
