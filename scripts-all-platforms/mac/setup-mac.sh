#!/bin/bash
# ReferralWriter AI - Setup Script (macOS)
# Run this once after cloning/downloading from GitHub

echo "🚀 ReferralWriter AI Setup (macOS)"
echo "==================================="

# 1. Check for Node.js
if ! command -v node &> /dev/null; then
  echo "❌ Node.js not found. Please install it from https://nodejs.org or run:"
  echo "   brew install node"
  exit 1
else
  echo "✓ Node.js $(node --version) found"
fi

# 2. Check for npm
if ! command -v npm &> /dev/null; then
  echo "❌ npm not found. Please install Node.js from https://nodejs.org"
  exit 1
else
  echo "✓ npm $(npm --version) found"
fi

# Note: macOS uses FSEvents for file watching - no inotify limit needed

# 3. Install backend dependencies
echo ""
echo "📦 Installing backend dependencies..."
cd backend && npm install
cd ..

# 4. Install frontend dependencies
echo ""
echo "📦 Installing frontend dependencies..."
cd frontend && npm install --legacy-peer-deps
cd ..

echo ""
echo "✅ Setup complete!"
echo ""
echo "To start the app, run: ./start-mac.sh"
