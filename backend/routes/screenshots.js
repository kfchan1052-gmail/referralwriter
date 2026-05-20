// backend/routes/screenshots.js
// Screenshot folder watcher + file serving route
// Requires: npm install chokidar

const express = require("express")
const router = express.Router()
const path = require("path")
const fs = require("fs")
const os = require("os")
const chokidar = require("chokidar")

// ── Configuration ─────────────────────────────────────────────────────────────
// Default screenshot folder per platform
function getDefaultScreenshotFolder() {
  const platform = process.platform
  const home = os.homedir()
  if (platform === "linux")  return path.join(home, "pictures", "writer-screenshots")
  if (platform === "darwin") return path.join(home, "Desktop")           // Mac saves to Desktop by default
  if (platform === "win32")  return path.join(home, "pictures", "writer-screenshots")
  return path.join(home, "Pictures")
}

const SCREENSHOT_FOLDER = process.env.SCREENSHOT_FOLDER || getDefaultScreenshotFolder()
const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp"]

// Keep track of WebSocket clients
let wsClients = []

// ── WebSocket setup (called from server.js) ───────────────────────────────────
function setupScreenshotWatcher(wss) {
  // Handle new WebSocket connections
  wss.on("connection", (ws, req) => {
    if (req.url === "/ws/screenshots") {
      wsClients.push(ws)
      console.log(`📸 Screenshot WebSocket client connected (${wsClients.length} total)`)

      // Send current list on connect
      const files = getScreenshotFiles()
      ws.send(JSON.stringify({ type: "init", files }))

      ws.on("close", () => {
        wsClients = wsClients.filter(c => c !== ws)
        console.log(`📸 Screenshot WebSocket client disconnected (${wsClients.length} remaining)`)
      })
    }
  })

  // Ensure screenshot folder exists
  if (!fs.existsSync(SCREENSHOT_FOLDER)) {
    try {
      fs.mkdirSync(SCREENSHOT_FOLDER, { recursive: true })
      console.log(`📁 Created screenshot folder: ${SCREENSHOT_FOLDER}`)
    } catch (e) {
      console.warn(`⚠️  Could not create screenshot folder: ${SCREENSHOT_FOLDER}`)
    }
  }

  // Watch the screenshot folder for new files
  const watcher = chokidar.watch(SCREENSHOT_FOLDER, {
    persistent: true,
    ignoreInitial: true,
    depth: 0, // Only watch top level
    awaitWriteFinish: { stabilityThreshold: 500, pollInterval: 100 },
  })

  watcher.on("add", (filePath) => {
    const ext = path.extname(filePath).toLowerCase()
    if (!IMAGE_EXTENSIONS.includes(ext)) return

    const fileInfo = getFileInfo(filePath)
    if (!fileInfo) return

    console.log(`📸 New screenshot detected: ${fileInfo.name}`)

    // Broadcast to all connected WebSocket clients
    const message = JSON.stringify({ type: "new_file", file: fileInfo })
    wsClients.forEach(ws => {
      try { ws.send(message) } catch (e) { /* ignore */ }
    })
  })

  watcher.on("unlink", (filePath) => {
    const name = path.basename(filePath)
    const message = JSON.stringify({ type: "removed_file", name })
    wsClients.forEach(ws => {
      try { ws.send(message) } catch (e) { /* ignore */ }
    })
  })

  console.log(`📸 Watching for screenshots in: ${SCREENSHOT_FOLDER}`)
}

// ── Helper functions ──────────────────────────────────────────────────────────
function getFileInfo(filePath) {
  try {
    const stat = fs.statSync(filePath)
    const name = path.basename(filePath)
    const ext = path.extname(name).toLowerCase()
    if (!IMAGE_EXTENSIONS.includes(ext)) return null
    return {
      name,
      path: filePath,
      size: stat.size,
      created: stat.birthtime.toISOString(),
      modified: stat.mtime.toISOString(),
    }
  } catch {
    return null
  }
}

function getScreenshotFiles() {
  try {
    if (!fs.existsSync(SCREENSHOT_FOLDER)) return []
    return fs.readdirSync(SCREENSHOT_FOLDER)
      .map(name => getFileInfo(path.join(SCREENSHOT_FOLDER, name)))
      .filter(Boolean)
      .sort((a, b) => new Date(b.modified) - new Date(a.modified)) // Newest first
      .slice(0, 50) // Max 50 files
  } catch {
    return []
  }
}

// ── REST Routes ───────────────────────────────────────────────────────────────

// GET /api/screenshots — list all screenshot files
router.get("/", (req, res) => {
  const files = getScreenshotFiles()
  res.json({
    success: true,
    folder: SCREENSHOT_FOLDER,
    files,
  })
})

// GET /api/screenshots/config — get folder config
router.get("/config", (req, res) => {
  res.json({
    success: true,
    folder: SCREENSHOT_FOLDER,
    platform: process.platform,
  })
})

// POST /api/screenshots/config — update folder path
router.post("/config", (req, res) => {
  const { folder } = req.body
  if (!folder) return res.status(400).json({ success: false, error: "folder required" })
  process.env.SCREENSHOT_FOLDER = folder
  res.json({ success: true, folder })
})

// GET /api/screenshots/file/:filename — serve a screenshot file as base64
router.get("/file/:filename", (req, res) => {
  const filename = path.basename(req.params.filename) // Prevent path traversal
  const filePath = path.join(SCREENSHOT_FOLDER, filename)

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: "File not found" })
  }

  const ext = path.extname(filename).toLowerCase().slice(1)
  const mimeType = ext === "jpg" || ext === "jpeg" ? "image/jpeg"
    : ext === "png" ? "image/png"
    : ext === "gif" ? "image/gif"
    : ext === "webp" ? "image/webp"
    : "image/png"

  const data = fs.readFileSync(filePath)
  const base64 = data.toString("base64")
  res.json({
    success: true,
    name: filename,
    mimeType,
    base64,
    dataUrl: `data:${mimeType};base64,${base64}`,
  })
})

// DELETE /api/screenshots/file/:filename — delete a screenshot
router.delete("/file/:filename", (req, res) => {
  const filename = path.basename(req.params.filename)
  const filePath = path.join(SCREENSHOT_FOLDER, filename)
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, error: "File not found" })
  }
  fs.unlinkSync(filePath)
  res.json({ success: true })
})

module.exports = { router, setupScreenshotWatcher }
