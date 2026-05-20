"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Camera, Upload, Trash2, FolderOpen, RefreshCw, CheckSquare, Square } from "lucide-react"

import { API_URL } from "@/lib/config"
const WS_URL = `${API_URL.replace("https://", "wss://").replace("http://", "ws://")}/ws/screenshots`

export interface ScreenshotFile {
  name: string
  modified: string
  size: number
  dataUrl?: string   // loaded on demand
  mimeType?: string
}

interface ScreenshotPanelProps {
  onSelectionChange: (selected: ScreenshotFile[]) => void
}

export function ScreenshotPanel({ onSelectionChange }: ScreenshotPanelProps) {
  const [files, setFiles] = useState<ScreenshotFile[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [folder, setFolder] = useState("")
  const [wsStatus, setWsStatus] = useState<"connecting" | "connected" | "disconnected">("disconnected")
  const [previewFile, setPreviewFile] = useState<ScreenshotFile | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const reconnectTimer = useRef<NodeJS.Timeout | null>(null)

  // ── Fetch file list from backend ──────────────────────────────────────────
  const fetchFiles = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/screenshots`, { credentials: "include" })
      const data = await res.json()
      if (data.success) {
        setFiles(data.files)
        setFolder(data.folder)
      }
    } catch {
      // Backend unavailable
    } finally {
      setLoading(false)
    }
  }, [])

  // ── Load image data for a file ────────────────────────────────────────────
  const loadFileData = useCallback(async (file: ScreenshotFile): Promise<ScreenshotFile> => {
    if (file.dataUrl) return file
    try {
      const res = await fetch(`${API_URL}/api/screenshots/file/${encodeURIComponent(file.name)}`, { credentials: "include" })
      const data = await res.json()
      if (data.success) {
        return { ...file, dataUrl: data.dataUrl, mimeType: data.mimeType }
      }
    } catch { /* ignore */ }
    return file
  }, [])

  // ── WebSocket connection ───────────────────────────────────────────────────
  const connectWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    setWsStatus("connecting")
    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setWsStatus("connected")
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)
        if (msg.type === "init") {
          setFiles(msg.files)
        } else if (msg.type === "new_file") {
          setFiles(prev => {
            // Avoid duplicates
            if (prev.find(f => f.name === msg.file.name)) return prev
            return [msg.file, ...prev]
          })
        } else if (msg.type === "removed_file") {
          setFiles(prev => prev.filter(f => f.name !== msg.name))
          setSelected(prev => { const s = new Set(prev); s.delete(msg.name); return s })
        }
      } catch { /* ignore */ }
    }

    ws.onclose = () => {
      setWsStatus("disconnected")
      // Auto-reconnect after 5 seconds
      reconnectTimer.current = setTimeout(connectWebSocket, 5000)
    }

    ws.onerror = () => {
      ws.close()
    }
  }, [])

  useEffect(() => {
    fetchFiles()
    connectWebSocket()
    return () => {
      wsRef.current?.close()
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current)
    }
  }, [fetchFiles, connectWebSocket])

  // ── Notify parent of selection changes ────────────────────────────────────
  useEffect(() => {
    const selectedFiles = files.filter(f => selected.has(f.name))
    onSelectionChange(selectedFiles)
  }, [selected, files, onSelectionChange])

  // ── Toggle selection ──────────────────────────────────────────────────────
  async function toggleSelect(file: ScreenshotFile) {
    const newSelected = new Set(selected)
    if (newSelected.has(file.name)) {
      newSelected.delete(file.name)
    } else {
      // Load image data when selected (needed for email attachment)
      const loaded = await loadFileData(file)
      setFiles(prev => prev.map(f => f.name === file.name ? loaded : f))
      newSelected.add(file.name)
    }
    setSelected(newSelected)
  }

  // ── Manual upload fallback ─────────────────────────────────────────────────
  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const uploadedFiles = e.target.files
    if (!uploadedFiles) return
    Array.from(uploadedFiles).forEach(file => {
      const reader = new FileReader()
      reader.onload = () => {
        const dataUrl = reader.result as string
        const newFile: ScreenshotFile = {
          name: file.name,
          modified: new Date().toISOString(),
          size: file.size,
          dataUrl,
          mimeType: file.type,
        }
        setFiles(prev => {
          if (prev.find(f => f.name === newFile.name)) return prev
          return [newFile, ...prev]
        })
      }
      reader.readAsDataURL(file)
    })
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  // ── Delete file ───────────────────────────────────────────────────────────
  async function handleDelete(file: ScreenshotFile, e: React.MouseEvent) {
    e.stopPropagation()
    try {
      await fetch(`${API_URL}/api/screenshots/file/${encodeURIComponent(file.name)}`, {
        method: "DELETE",
        credentials: "include",
      })
    } catch { /* ignore for manually uploaded files */ }
    setFiles(prev => prev.filter(f => f.name !== file.name))
    setSelected(prev => { const s = new Set(prev); s.delete(file.name); return s })
    if (previewFile?.name === file.name) setPreviewFile(null)
  }

  // ── Preview ───────────────────────────────────────────────────────────────
  async function handlePreview(file: ScreenshotFile) {
    const loaded = await loadFileData(file)
    setFiles(prev => prev.map(f => f.name === file.name ? loaded : f))
    setPreviewFile(loaded)
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes}B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
  }

  function formatTime(iso: string) {
    try {
      return new Date(iso).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })
    } catch { return "" }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Screenshots
          </Label>
          {/* WebSocket status dot */}
          <div
            className={`h-1.5 w-1.5 rounded-full ${wsStatus === "connected" ? "bg-green-500" : wsStatus === "connecting" ? "bg-yellow-500" : "bg-red-400"}`}
            title={wsStatus === "connected" ? "Auto-detecting screenshots" : wsStatus === "connecting" ? "Connecting..." : "Not connected - use Upload"}
          />
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2"
            onClick={fetchFiles}
            title="Refresh list"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2"
            onClick={() => fileInputRef.current?.click()}
            title="Upload screenshot manually"
          >
            <Upload className="h-3 w-3 mr-1" />
            <span className="text-xs">Upload</span>
          </Button>
        </div>
      </div>

      {/* Folder path */}
      {folder && (
        <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground truncate" title={folder}>
          <FolderOpen className="h-3 w-3 flex-shrink-0" />
          <span className="truncate">{folder}</span>
        </div>
      )}

      {/* File list */}
      <ScrollArea className="flex-1">
        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
            <Camera className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground">No screenshots yet</p>
            <p className="text-xs text-muted-foreground/60">
              Screenshots saved to your folder will appear here automatically, or use Upload
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {files.map((file) => (
              <div
                key={file.name}
                className={`flex items-center gap-2 rounded-md border p-2 cursor-pointer transition-colors ${
                  selected.has(file.name)
                    ? "border-primary bg-primary/10"
                    : "border-border hover:bg-muted/50"
                }`}
                onClick={() => toggleSelect(file)}
              >
                {/* Checkbox */}
                <div className="flex-shrink-0 text-primary">
                  {selected.has(file.name)
                    ? <CheckSquare className="h-4 w-4" />
                    : <Square className="h-4 w-4 text-muted-foreground" />
                  }
                </div>

                {/* Thumbnail */}
                <div
                  className="flex-shrink-0 h-10 w-14 rounded border border-border bg-muted overflow-hidden cursor-zoom-in"
                  onClick={(e) => { e.stopPropagation(); handlePreview(file) }}
                >
                  {file.dataUrl ? (
                    <img src={file.dataUrl} alt={file.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center">
                      <Camera className="h-4 w-4 text-muted-foreground/40" />
                    </div>
                  )}
                </div>

                {/* File info */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate" title={file.name}>
                    {file.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatTime(file.modified)} · {formatSize(file.size)}
                  </p>
                </div>

                {/* Delete */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 w-6 p-0 flex-shrink-0 text-muted-foreground hover:text-destructive"
                  onClick={(e) => handleDelete(file, e)}
                  title="Remove"
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Selection count */}
      {selected.size > 0 && (
        <div className="mt-2 rounded-md bg-primary/10 px-2 py-1 text-xs text-primary">
          {selected.size} screenshot{selected.size > 1 ? "s" : ""} selected — will attach to email
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleUpload}
      />

      {/* Preview modal */}
      {previewFile?.dataUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
          onClick={() => setPreviewFile(null)}
        >
          <div className="relative max-w-3xl max-h-[80vh] rounded-lg overflow-hidden shadow-2xl">
            <img
              src={previewFile.dataUrl}
              alt={previewFile.name}
              className="max-w-full max-h-[80vh] object-contain"
            />
            <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-3 py-2 text-xs text-white">
              {previewFile.name}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
