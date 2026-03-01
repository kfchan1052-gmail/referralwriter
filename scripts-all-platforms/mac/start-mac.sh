#!/bin/bash
# ReferralWriter AI - Start Script (macOS)
# Starts both backend and frontend servers

echo "🚀 Starting ReferralWriter AI (macOS)..."
echo "========================================="

# Kill any existing instances
echo "🧹 Cleaning up old processes..."
pkill -f "node server.js" 2>/dev/null
pkill -f "next dev" 2>/dev/null
sleep 1

# Get the directory of this script
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Start backend
echo "⚙️  Starting backend on port 3003..."
cd "$DIR/backend" && node server.js &
BACKEND_PID=$!
sleep 2

# Check backend started
if curl -s http://localhost:3003/api/health > /dev/null; then
  echo "   Backend running ✓"
else
  echo "   ⚠️  Backend may have failed to start"
fi

# Start frontend
echo "🖥️  Starting frontend on port 3002..."
cd "$DIR/frontend" && npm run dev -- -p 3002 &
FRONTEND_PID=$!

echo ""
echo "✅ ReferralWriter AI is starting!"
echo "   Frontend: http://localhost:3002"
echo "   Backend:  http://localhost:3003"
echo ""
echo "Press Ctrl+C to stop both servers"

# Wait and handle Ctrl+C
trap "echo '🛑 Stopping servers...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" INT
wait
