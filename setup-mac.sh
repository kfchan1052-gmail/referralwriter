#!/bin/bash

# ============================================================
# ReferralWriter AI — macOS Setup Script
# ============================================================

set -e

CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${CYAN}"
echo "  ╔══════════════════════════════════════╗"
echo "  ║     ReferralWriter AI — Setup        ║"
echo "  ║              macOS                   ║"
echo "  ╚══════════════════════════════════════╝"
echo -e "${NC}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ── 1. Check / Install Node.js ────────────────────────────
echo -e "${CYAN}[1/5] Checking Node.js...${NC}"
if ! command -v node &> /dev/null; then
  echo -e "${YELLOW}Node.js not found.${NC}"
  if command -v brew &> /dev/null; then
    echo -e "${CYAN}Installing Node.js via Homebrew...${NC}"
    brew install node@20
  else
    echo -e "${RED}Homebrew not found. Please install Node.js manually from https://nodejs.org${NC}"
    exit 1
  fi
else
  NODE_VER=$(node -v)
  echo -e "${GREEN}Node.js already installed: $NODE_VER${NC}"
fi

# ── 2. Install dependencies ───────────────────────────────
echo -e "${CYAN}[2/5] Installing backend dependencies...${NC}"
cd "$SCRIPT_DIR/backend"
npm install
echo -e "${GREEN}Backend dependencies installed.${NC}"

echo -e "${CYAN}      Installing frontend dependencies...${NC}"
cd "$SCRIPT_DIR/frontend"
npm install --legacy-peer-deps
echo -e "${GREEN}Frontend dependencies installed.${NC}"
cd "$SCRIPT_DIR"

# ── 3. Create .env file ───────────────────────────────────
echo -e "${CYAN}[3/5] Setting up backend .env file...${NC}"
ENV_FILE="$SCRIPT_DIR/backend/.env"

if [ -f "$ENV_FILE" ]; then
  echo -e "${YELLOW}.env file already exists. Skipping. (Delete it and re-run to recreate)${NC}"
else
  echo ""
  echo -e "${YELLOW}Please enter your configuration values (press Enter to leave blank):${NC}"
  echo ""

  read -p "  Anthropic API Key: " ANTHROPIC_KEY
  read -p "  Deepgram API Key:  " DEEPGRAM_KEY
  read -p "  Gmail App Password (for email sending): " EMAIL_PASS
  read -p "  Session Secret (any random string): " SESSION_SECRET

  cat > "$ENV_FILE" << EOF
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=referralwriter1@gmail.com
EMAIL_PASS=${EMAIL_PASS}
EMAIL_FROM=ReferralWriter <referralwriter1@gmail.com>
SESSION_SECRET=${SESSION_SECRET:-referralwriter-secret-key}
ANTHROPIC_API_KEY=${ANTHROPIC_KEY}
DEEPGRAM_API_KEY=${DEEPGRAM_KEY}
EOF

  echo -e "${GREEN}.env file created at backend/.env${NC}"
fi

# ── 4. Set up database ────────────────────────────────────
echo -e "${CYAN}[4/5] Setting up database...${NC}"
DB_DIR="$SCRIPT_DIR/backend/db"
DB_FILE="$DB_DIR/app.db"
mkdir -p "$DB_DIR"

if [ -f "$DB_FILE" ]; then
  echo -e "${GREEN}app.db already exists. Skipping.${NC}"
else
  echo ""
  echo -e "${YELLOW}No app.db found. Options:${NC}"
  echo "  1) Copy from another machine (scp)"
  echo "  2) Create a fresh empty database"
  echo ""
  read -p "  Choose [1/2]: " DB_CHOICE

  if [ "$DB_CHOICE" = "1" ]; then
    echo ""
    read -p "  Source PC username: " SRC_USER
    read -p "  Source PC IP address: " SRC_IP
    read -p "  Source path (default: ~/Desktop/Projects/clients/dental/writer-v1s/backend/db/app.db): " SRC_PATH
    SRC_PATH=${SRC_PATH:-"~/Desktop/Projects/clients/dental/writer-v1s/backend/db/app.db"}
    echo -e "${CYAN}Copying database...${NC}"
    scp "${SRC_USER}@${SRC_IP}:${SRC_PATH}" "$DB_FILE"
    echo -e "${GREEN}Database copied successfully.${NC}"
  else
    echo -e "${CYAN}Creating fresh database with schema...${NC}"
    node -e "
const Database = require('better-sqlite3');
const db = new Database('$DB_FILE');
db.exec(\`
  CREATE TABLE IF NOT EXISTS practitioner (
    prac_id INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name TEXT, last_name TEXT, salutation TEXT,
    speciality TEXT, ahpra_no TEXT
  );
  CREATE TABLE IF NOT EXISTS practice (
    practice_id INTEGER PRIMARY KEY AUTOINCREMENT,
    practice_name TEXT, street_no TEXT, street_name TEXT,
    street_type TEXT, suburb TEXT, post_code TEXT,
    phone_no TEXT, practice_email TEXT
  );
  CREATE TABLE IF NOT EXISTS contact_details (
    prac_id INTEGER, practice_id INTEGER,
    practitioner_email TEXT, practitioner_phone_no TEXT
  );
  CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_no TEXT, username TEXT UNIQUE, password_hash TEXT,
    role TEXT DEFAULT 'Doctor', first_name TEXT, last_name TEXT,
    salutation TEXT DEFAULT 'Dr', post_nominals TEXT,
    speciality TEXT, clinic_name TEXT, address_line1 TEXT,
    address_line2 TEXT, phone TEXT, email TEXT,
    provider_number TEXT, ahpra_number TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
\`);
db.close();
console.log('Fresh database created.');
"
    echo -e "${YELLOW}Fresh database created. You will need to create a user account.${NC}"
  fi
fi

# ── 5. Done — offer to start ──────────────────────────────
echo ""
echo -e "${GREEN}╔══════════════════════════════════════╗${NC}"
echo -e "${GREEN}║         Setup complete! ✓            ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════╝${NC}"
echo ""
echo -e "  Frontend: ${CYAN}http://localhost:3002${NC}"
echo -e "  Backend:  ${CYAN}http://localhost:3003${NC}"
echo ""
read -p "Start the app now? [y/N]: " START_NOW
if [[ "$START_NOW" =~ ^[Yy]$ ]]; then
  echo -e "${CYAN}Starting ReferralWriter AI...${NC}"
  cd "$SCRIPT_DIR"
  ./start-mac.sh
fi
