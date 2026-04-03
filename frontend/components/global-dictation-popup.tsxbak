"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { Mic, MicOff, Pencil, Trash2, X, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

const DEEPGRAM_API_KEY = "0a24be660662c358051b6a32a5a69742cf8d6b0b"
import { API_URL } from "@/lib/config"

export interface ParsedFields {
  recipientSalutation?: string
  recipientFirstName?: string
  recipientLastName?: string
  recipientClinicName?: string
  patientName?: string
  patientDOB?: string
  body?: string
}

interface GlobalDictationPopupProps {
  onClose: () => void
  onSave: (fields: ParsedFields, rawText: string) => void
}

export function GlobalDictationPopup({ onClose, onSave }: GlobalDictationPopupProps) {
  const [rawText, setRawText] = useState("")
  const [interimText, setInterimText] = useState("")
  const [isListening, setIsListening] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isParsing, setIsParsing] = useState(false)
  const [parsedFields, setParsedFields] = useState<ParsedFields | null>(null)
  const [statusMsg, setStatusMsg] = useState("Click the microphone to start dictating")

  const wsRef = useRef<WebSocket | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const confirmedTextRef = useRef("")
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-scroll textarea as text grows
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.scrollTop = textareaRef.current.scrollHeight
    }
  }, [rawText, interimText])

  // Start Deepgram on mount
  useEffect(() => {
    startListening()
    return () => stopListening()
  }, [])

  async function startListening() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      confirmedTextRef.current = rawText

      const ws = new WebSocket(
        `wss://api.deepgram.com/v1/listen?language=en-AU&model=nova-2-medical&punctuate=true&interim_results=true`,
        ["token", DEEPGRAM_API_KEY]
      )

      ws.onopen = () => {
        setIsListening(true)
        setStatusMsg("Listening… speak now")
        const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" })
        mediaRecorder.ondataavailable = (e) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(e.data)
        }
        mediaRecorder.start(250)
        mediaRecorderRef.current = mediaRecorder
      }

      ws.onmessage = (msg) => {
        const data = JSON.parse(msg.data)
        const transcript = data?.channel?.alternatives?.[0]?.transcript
        if (!transcript) return

        if (data.is_final) {
          confirmedTextRef.current = confirmedTextRef.current + transcript + " "
          setRawText(confirmedTextRef.current)
          setInterimText("")
        } else {
          setInterimText(transcript)
        }
      }

      ws.onerror = () => stopListening()
      ws.onclose = () => {
        setIsListening(false)
        setStatusMsg("Microphone stopped")
      }

      wsRef.current = ws
    } catch {
      setStatusMsg("⚠ Microphone access denied")
    }
  }

  function stopListening() {
    mediaRecorderRef.current?.stop()
    wsRef.current?.close()
    streamRef.current?.getTracks().forEach(t => t.stop())
    setIsListening(false)
    setInterimText("")
  }

  function toggleListening() {
    if (isListening) {
      stopListening()
      setStatusMsg("Paused — click mic to resume")
    } else {
      startListening()
    }
  }

  function handleClear() {
    stopListening()
    setRawText("")
    setInterimText("")
    setParsedFields(null)
    confirmedTextRef.current = ""
    setStatusMsg("Cleared — click the microphone to start again")
  }

  async function parseWithClaude(text: string): Promise<ParsedFields> {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{
          role: "user",
          content: `You are a medical referral letter assistant. Extract structured information from this dictated text and return ONLY a JSON object with these fields (omit any field not mentioned):
- recipientSalutation (Dr, Mr, Mrs, Ms, Prof)
- recipientFirstName
- recipientLastName
- recipientClinicName
- patientName (full name)
- patientDOB (date of birth, any format found)
- body (the main clinical/referral content, everything that is not patient or recipient info)

Dictated text: "${text}"

Return ONLY valid JSON, no explanation.`
        }]
      })
    })
    const result = await response.json()
    const content = result.content?.[0]?.text || "{}"
    try {
      return JSON.parse(content.replace(/```json|```/g, "").trim())
    } catch {
      return { body: text }
    }
  }

  async function handleSaveClose() {
    if (!rawText.trim()) {
      onClose()
      return
    }

    setIsParsing(true)
    setStatusMsg("AI is analysing your dictation…")
    stopListening()

    try {
      const fields = await parseWithClaude(rawText)
      setParsedFields(fields)
      onSave(fields, rawText)
      onClose()
    } catch {
      // Fallback: send everything to body
      onSave({ body: rawText }, rawText)
      onClose()
    } finally {
      setIsParsing(false)
    }
  }

  const displayText = rawText + (interimText ? interimText : "")

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Popup — floats over lower-middle panel */}
      <div className="fixed z-50 bottom-[80px] left-1/2 -translate-x-1/2 w-[640px] max-w-[95vw] rounded-xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-3 bg-card">
          <div className="flex items-center gap-3">
            {/* Pulsing mic icon */}
            <div className="relative flex items-center justify-center">
              {isListening && (
                <span className="absolute inline-flex h-8 w-8 rounded-full bg-red-500 opacity-40 animate-ping" />
              )}
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full cursor-pointer transition-colors ${
                  isListening ? "bg-red-500 text-white" : "bg-muted text-muted-foreground"
                }`}
                onClick={toggleListening}
                title={isListening ? "Pause dictation" : "Resume dictation"}
              >
                {isListening ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Global Dictation</h3>
              <p className="text-[11px] text-muted-foreground">{statusMsg}</p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsEditing(!isEditing)
                setTimeout(() => textareaRef.current?.focus(), 50)
              }}
              className="h-7 px-3 text-xs"
              title="Edit dictated text"
            >
              <Pencil className="mr-1 h-3 w-3" />
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClear}
              className="h-7 px-3 text-xs text-destructive hover:text-destructive"
              title="Clear all text"
            >
              <Trash2 className="mr-1 h-3 w-3" />
              Clear
            </Button>
            <Button
              size="sm"
              onClick={handleSaveClose}
              disabled={isParsing}
              className="h-7 px-3 text-xs"
              title="Save and close"
            >
              {isParsing ? (
                <><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Analysing…</>
              ) : (
                <><X className="mr-1 h-3 w-3" /> Save & Close</>
              )}
            </Button>
          </div>
        </div>

        {/* Text area */}
        <div className="relative p-4 bg-background">
          {isEditing ? (
            <textarea
              ref={textareaRef}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value)
                confirmedTextRef.current = e.target.value
              }}
              className="w-full h-48 resize-none rounded-md border border-border bg-card p-3 text-sm text-foreground outline-none focus:ring-1 focus:ring-primary font-mono"
              placeholder="Edit your dictation here…"
            />
          ) : (
            <div
              className="w-full h-48 overflow-y-auto rounded-md border border-border bg-card p-3 text-sm leading-relaxed cursor-text"
              onClick={() => setIsEditing(true)}
            >
              {displayText ? (
                <>
                  <span className="text-foreground">{rawText}</span>
                  {interimText && (
                    <span className="text-muted-foreground italic">{interimText}</span>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground italic">
                  {isListening ? "Listening… start speaking" : "No dictation yet"}
                </span>
              )}
            </div>
          )}

          {/* Live indicator */}
          {isListening && (
            <div className="absolute bottom-6 right-6 flex items-center gap-1.5 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
              LIVE
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="border-t border-border px-5 py-2 bg-card flex items-center justify-between">
          <p className="text-[11px] text-muted-foreground">
            AI will extract patient, recipient & clinical fields automatically on Save
          </p>
          <p className="text-[11px] text-muted-foreground">
            Deepgram nova-2-medical · en-AU
          </p>
        </div>
      </div>
    </>
  )
}
