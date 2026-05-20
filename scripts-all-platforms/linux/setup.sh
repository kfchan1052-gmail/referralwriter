#!/bin/bash
# ReferralWriter AI - Setup Script
# Run this once after cloning/downloading from GitHub

echo "🚀 ReferralWriter AI Setup"
echo "=========================="

# 1. Fix inotify watch limit (required for Next.js on Linux)
echo "📁 Setting inotify limits..."
if ! grep -q "fs.inotify.max_user_watches=524288" /etc/sysctl.conf; then
  echo fs.inotify.max_user_watches=524288 | sudo tee -a /etc/sysctl.conf
  echo fs.inotify.max_user_instances=512 | sudo tee -a /etc/sysctl.conf
  sudo sysctl -p
else
  echo "   inotify limits already set ✓"
fi

# 2. Install backend dependencies
echo "📦 Installing backend dependencies..."
cd backend && npm install
cd ..

# 3. Install frontend dependencies
echo "📦 Installing frontend dependencies..."
cd frontend && npm install --legacy-peer-deps
cd ..

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start the app, run: ./start.sh"
