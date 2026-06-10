#!/bin/bash
set -e

echo "============================================="
echo "  SCHOOL MANAGEMENT SYSTEM — LOCAL SETUP"
echo "============================================="
echo ""

# Check Node.js v18+
if ! command -v node &>/dev/null; then
  echo "[ERROR] Node.js not found. Install v18+ from https://nodejs.org"
  exit 1
fi

NODE_VER=$(node -e "process.stdout.write(process.version.replace('v','').split('.')[0])")
if [ "$NODE_VER" -lt 18 ]; then
  echo "[WARN] Node.js v${NODE_VER} found. v18+ is recommended."
fi
echo "[OK] Node.js: $(node --version)"

# Check .env
if [ ! -f .env ]; then
  if [ -f .env.example ]; then
    cp .env.example .env
    echo "[ACTION] .env created from template."
  else
    echo "[INFO] No .env.example found — using defaults."
  fi
fi

# Install dependencies
if [ ! -d node_modules ]; then
  echo "[INFO] Installing dependencies..."
  npm install
  echo "[OK] Dependencies installed."
else
  echo "[OK] Dependencies already installed."
fi

# Get local IP
if command -v ip &>/dev/null; then
  LOCAL_IP=$(ip route get 1.1.1.1 2>/dev/null | awk '{print $7; exit}')
elif command -v ifconfig &>/dev/null; then
  LOCAL_IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
else
  LOCAL_IP="(unknown)"
fi

echo ""
echo "============================================="
echo "  Starting SchoolERP server..."
echo "============================================="
echo ""
echo "  Local:   http://localhost:3000"
echo "  Network: http://$LOCAL_IP:3000"
echo ""
echo "  Login credentials:"
echo "    Admin:   admin / admin123"
echo "    Teacher: teacher / teacher123"
echo "    Finance: finance / finance123"
echo "    Student portal: /frontend/portal/"
echo ""
echo "============================================="

# Open browser (try common launchers)
(sleep 2 && (xdg-open http://localhost:3000 2>/dev/null || open http://localhost:3000 2>/dev/null || true)) &

# Start server
node backend/server.js
