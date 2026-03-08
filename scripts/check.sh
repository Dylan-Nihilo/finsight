#!/usr/bin/env bash

echo "=== FinSight Health Check — $(date '+%Y-%m-%d %H:%M:%S') ==="

# Backend
BACKEND=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8000/health 2>/dev/null || echo "000")
if [ "$BACKEND" = "200" ]; then
    echo "[OK]   Backend :8000"
    DOCS=$(curl -s http://localhost:8000/api/documents 2>/dev/null | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "?")
    echo "       Documents indexed: $DOCS"
else
    echo "[FAIL] Backend :8000 (HTTP $BACKEND)"
fi

# Frontend
FRONTEND=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000 2>/dev/null || echo "000")
if [ "$FRONTEND" = "200" ]; then
    echo "[OK]   Frontend :3000"
else
    echo "[FAIL] Frontend :3000 (HTTP $FRONTEND)"
fi

# System
echo ""
echo "=== System ==="
echo "Disk:   $(df -h /opt/finsight 2>/dev/null | tail -1 | awk '{print $3"/"$2" ("$5" used)"}' || echo 'N/A')"
echo "Memory: $(free -h | grep Mem | awk '{print $3"/"$2}')"
echo "Load:   $(uptime | awk -F'load average:' '{print $2}')"

# Services (systemd)
if command -v systemctl &> /dev/null; then
    echo ""
    echo "=== Services ==="
    for svc in finsight-backend finsight-frontend; do
        STATUS=$(systemctl is-active "$svc" 2>/dev/null || echo "not-found")
        case "$STATUS" in
            active)   echo "[RUN]  $svc" ;;
            inactive) echo "[STOP] $svc" ;;
            *)        echo "[????] $svc ($STATUS)" ;;
        esac
    done
fi
