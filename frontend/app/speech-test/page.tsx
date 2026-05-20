"use client"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Mic, StopCircle, RotateCcw, CheckCircle, XCircle } from "lucide-react"

// ── Configuration ──────────────────────────────────────────────
const DEEPGRAM_API_KEY = "0a24be660662c358051b6a32a5a69742cf8d6b0b"

// Standard medical reference text for comparison
const REFERENCE_TEXT = `This patient presents with a history of dental caries affecting the lower left first molar. 
Clinical examination reveals periapical pathology with associated endodontic involvement. 
The patient reports chronic odontogenic pain radiating to the mandibular region. 
Assessment indicates the need for root canal treatment followed by prosthodontic restoration. 
The patient has no significant medical contraindications and provides informed consent for the proposed treatment plan.`

// Medical terms to specifically check
const MEDICAL_TERMS = [
  "dental caries", "periapical", "endodontic", "odontogenic",
  "mandibular", "prosthodontic", "contraindications"
]

// ── Types ──────────────────────────────────────────────────────
interface TestResult {
  engine: string
  transcript: string
  latencyMs: number
  wordCount: number
  wer: number
  medicalTermsFound: string[]
  medicalTermsMissed: string[]
  timestamp: string
}

// ── Utility functions ──────────────────────────────────────────
function calculateWER(reference: string, hypothesis: string): number {
  const ref = reference.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/)
  const hyp = hypothesis.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/)
  
  // Simple WER using Levenshtein distance on word level
  const dp: number[][] = Array(ref.length + 1).fill(null).map(() => Array(hyp.length + 1).fill(0))
  for (let i = 0; i <= ref.length; i++) dp[i][0] = i
  for (let j = 0; j <= hyp.length; j++) dp[0][j] = j
  
  for (let i = 1; i <= ref.length; i++) {
    for (let j = 1; j <= hyp.length; j++) {
      if (ref[i-1] === hyp[j-1]) {
        dp[i][j] = dp[i-1][j-1]
      } else {
        dp[i][j] = 1 + Math.min(dp[i-1][j], dp[j-1] ? dp[i][j-1] : Infinity, dp[i-1][j-1])
      }
    }
  }
  return Math.round((dp[ref.length][hyp.length] / ref.length) * 100)
}

function checkMedicalTerms(transcript: string): { found: string[], missed: string[] } {
  const lower = transcript.toLowerCase()
  const found: string[] = []
  const missed: string[] = []
  MEDICAL_TERMS.forEach(term => {
    if (lower.includes(term.toLowerCase())) found.push(term)
    else missed.push(term)
  })
  return { found, missed }
}

// ── Recording Panel Component ──────────────────────────────────
function RecordingPanel({
  engine,
  color,
  onResult,
}: {
  engine: "WebKit" | "Deepgram"
  color: string
  onResult: (result: TestResult) => void
}) {
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState("")
  const [interimText, setInterimText] = useState("")
  const [status, setStatus] = useState("Ready")
  const [latency, setLatency] = useState<number | null>(null)
  const [done, setDone] = useState(false)

  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const startTimeRef = useRef<number>(0)
  const firstResultTimeRef = useRef<number | null>(null)
  const confirmedRef = useRef<string>("")

  function reset() {
    setTranscript("")
    setInterimText("")
    setStatus("Ready")
    setLatency(null)
    setDone(false)
    confirmedRef.current = ""
    firstResultTimeRef.current = null
  }

  // ── WebKit recording ────────────────────────────────────────
  function startWebKit() {
    const SpeechRecognitionClass =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognitionClass) {
      setStatus("Not supported in this browser")
      return
    }

    const recognition = new SpeechRecognitionClass()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = "en-AU"

    confirmedRef.current = ""
    startTimeRef.current = Date.now()
    firstResultTimeRef.current = null

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      if (firstResultTimeRef.current === null) {
        firstResultTimeRef.current = Date.now()
        setLatency(firstResultTimeRef.current - startTimeRef.current)
      }

      let finalT = ""
      let interimT = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript
        if (event.results[i].isFinal) finalT += t
        else interimT += t
      }
      if (finalT) {
        confirmedRef.current += finalT
        setInterimText("")
      }
      if (interimT) setInterimText(interimT)
      setTranscript(confirmedRef.current + interimT)
    }

    recognition.onerror = () => setStatus("Error")
    recognition.onend = () => {
      setIsRecording(false)
      setInterimText("")
      setStatus("Done")
    }

    recognitionRef.current = recognition
    recognition.start()
    setIsRecording(true)
    setStatus("Listening...")
  }

  function stopWebKit() {
    recognitionRef.current?.stop()
  }

  // ── Deepgram recording ──────────────────────────────────────
  async function startDeepgram() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      confirmedRef.current = ""
      startTimeRef.current = Date.now()
      firstResultTimeRef.current = null

      const ws = new WebSocket(
        `wss://api.deepgram.com/v1/listen?language=en-AU&model=nova-2-medical&punctuate=true&interim_results=true`,
        ["token", DEEPGRAM_API_KEY]
      )

      ws.onopen = () => {
        setIsRecording(true)
        setStatus("Listening...")
        const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" })
        mediaRecorder.ondataavailable = (e) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(e.data)
        }
        mediaRecorder.start(250)
        mediaRecorderRef.current = mediaRecorder
      }

      ws.onmessage = (msg) => {
        const data = JSON.parse(msg.data)
        const t = data?.channel?.alternatives?.[0]?.transcript
        if (!t) return

        if (firstResultTimeRef.current === null) {
          firstResultTimeRef.current = Date.now()
          setLatency(firstResultTimeRef.current - startTimeRef.current)
        }

        if (data.is_final) {
          confirmedRef.current += t + " "
          setInterimText("")
        } else {
          setInterimText(t)
        }
        setTranscript(confirmedRef.current + (data.is_final ? "" : t))
      }

      ws.onerror = () => setStatus("WebSocket error")
      ws.onclose = () => {
        setIsRecording(false)
        setInterimText("")
        setStatus("Done")
        stream.getTracks().forEach(t => t.stop())
      }

      wsRef.current = ws
    } catch {
      setStatus("Microphone access denied")
    }
  }

  function stopDeepgram() {
    mediaRecorderRef.current?.stop()
    wsRef.current?.close()
  }

  function handleStart() {
    reset()
    if (engine === "WebKit") startWebKit()
    else startDeepgram()
  }

  function handleStop() {
    if (engine === "WebKit") stopWebKit()
    else stopDeepgram()
  }

  function handleSubmit() {
    const { found, missed } = checkMedicalTerms(transcript)
    const wer = calculateWER(REFERENCE_TEXT, transcript)
    const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length
    onResult({
      engine,
      transcript,
      latencyMs: latency ?? 0,
      wordCount,
      wer,
      medicalTermsFound: found,
      medicalTermsMissed: missed,
      timestamp: new Date().toLocaleTimeString(),
    })
    setDone(true)
  }

  return (
    <div className={`flex flex-col gap-3 rounded-xl border-2 ${color} bg-card p-5`}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wider">{engine}</h2>
        <span className={`text-xs px-2 py-0.5 rounded-full ${isRecording ? "bg-red-100 text-red-600" : "bg-muted text-muted-foreground"}`}>
          {status}
        </span>
      </div>

      {/* Transcript area */}
      <div className="relative min-h-[140px] rounded-lg border border-border bg-muted/30 p-3 text-xs text-foreground font-mono">
        {transcript || <span className="text-muted-foreground italic">Transcript will appear here...</span>}
        {interimText && (
          <span className="text-muted-foreground italic"> {interimText}</span>
        )}
        {isRecording && (
          <span className="absolute top-2 right-2 flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          </span>
        )}
      </div>

      {/* Latency */}
      {latency !== null && (
        <p className="text-xs text-muted-foreground">
          ⚡ First result latency: <strong>{latency}ms</strong>
        </p>
      )}

      {/* Controls */}
      <div className="flex gap-2">
        {!isRecording ? (
          <Button size="sm" onClick={handleStart} disabled={done} className="h-8 text-xs">
            <Mic className="mr-1 h-3 w-3" /> Start Recording
          </Button>
        ) : (
          <Button size="sm" variant="destructive" onClick={handleStop} className="h-8 text-xs">
            <StopCircle className="mr-1 h-3 w-3" /> Stop
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={reset} className="h-8 text-xs">
          <RotateCcw className="mr-1 h-3 w-3" /> Reset
        </Button>
        {!isRecording && transcript && !done && (
          <Button size="sm" variant="secondary" onClick={handleSubmit} className="h-8 text-xs">
            Submit Result
          </Button>
        )}
        {done && <span className="text-xs text-green-600 flex items-center gap-1"><CheckCircle className="h-3 w-3" /> Submitted</span>}
      </div>
    </div>
  )
}

// ── Main Test Page ─────────────────────────────────────────────
export default function SpeechTestPage() {
  const [results, setResults] = useState<TestResult[]>([])

  function handleResult(result: TestResult) {
    setResults(prev => {
      const filtered = prev.filter(r => r.engine !== result.engine)
      return [...filtered, result]
    })
  }

  const webkit = results.find(r => r.engine === "WebKit")
  const deepgram = results.find(r => r.engine === "Deepgram")

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-foreground">Speech-to-Text Comparison</h1>
          <p className="text-sm text-muted-foreground mt-1">WebKit Speech API vs Deepgram Nova-2 Medical</p>
        </div>

        {/* Reference text */}
        <div className="mb-6 rounded-lg border border-border bg-muted/30 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            📋 Reference Text — Read this aloud for both engines
          </h3>
          <p className="text-sm text-foreground leading-relaxed font-serif">{REFERENCE_TEXT}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {MEDICAL_TERMS.map(term => (
              <span key={term} className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                {term}
              </span>
            ))}
          </div>
        </div>

        {/* Two recording panels side by side */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <RecordingPanel engine="WebKit" color="border-blue-300" onResult={handleResult} />
          <RecordingPanel engine="Deepgram" color="border-green-300" onResult={handleResult} />
        </div>

        {/* Results comparison table */}
        {results.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-5">
            <h3 className="text-sm font-bold uppercase tracking-wider mb-4">📊 Results Comparison</h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 text-muted-foreground font-medium">Metric</th>
                  <th className="text-center py-2 text-blue-600 font-medium">WebKit</th>
                  <th className="text-center py-2 text-green-600 font-medium">Deepgram</th>
                  <th className="text-center py-2 text-muted-foreground font-medium">Winner</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border/50">
                  <td className="py-2 text-muted-foreground">First Result Latency</td>
                  <td className="py-2 text-center">{webkit ? `${webkit.latencyMs}ms` : "—"}</td>
                  <td className="py-2 text-center">{deepgram ? `${deepgram.latencyMs}ms` : "—"}</td>
                  <td className="py-2 text-center">
                    {webkit && deepgram && (
                      webkit.latencyMs < deepgram.latencyMs
                        ? <span className="text-blue-600 font-medium">WebKit ✓</span>
                        : <span className="text-green-600 font-medium">Deepgram ✓</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 text-muted-foreground">Word Error Rate</td>
                  <td className="py-2 text-center">{webkit ? `${webkit.wer}%` : "—"}</td>
                  <td className="py-2 text-center">{deepgram ? `${deepgram.wer}%` : "—"}</td>
                  <td className="py-2 text-center">
                    {webkit && deepgram && (
                      webkit.wer < deepgram.wer
                        ? <span className="text-blue-600 font-medium">WebKit ✓</span>
                        : <span className="text-green-600 font-medium">Deepgram ✓</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 text-muted-foreground">Words Transcribed</td>
                  <td className="py-2 text-center">{webkit ? webkit.wordCount : "—"}</td>
                  <td className="py-2 text-center">{deepgram ? deepgram.wordCount : "—"}</td>
                  <td className="py-2 text-center">
                    {webkit && deepgram && (
                      webkit.wordCount > deepgram.wordCount
                        ? <span className="text-blue-600 font-medium">WebKit ✓</span>
                        : webkit.wordCount < deepgram.wordCount
                        ? <span className="text-green-600 font-medium">Deepgram ✓</span>
                        : <span className="text-muted-foreground">Tie</span>
                    )}
                  </td>
                </tr>
                <tr className="border-b border-border/50">
                  <td className="py-2 text-muted-foreground">Medical Terms Found</td>
                  <td className="py-2 text-center">{webkit ? `${webkit.medicalTermsFound.length}/${MEDICAL_TERMS.length}` : "—"}</td>
                  <td className="py-2 text-center">{deepgram ? `${deepgram.medicalTermsFound.length}/${MEDICAL_TERMS.length}` : "—"}</td>
                  <td className="py-2 text-center">
                    {webkit && deepgram && (
                      webkit.medicalTermsFound.length > deepgram.medicalTermsFound.length
                        ? <span className="text-blue-600 font-medium">WebKit ✓</span>
                        : webkit.medicalTermsFound.length < deepgram.medicalTermsFound.length
                        ? <span className="text-green-600 font-medium">Deepgram ✓</span>
                        : <span className="text-muted-foreground">Tie</span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Medical terms detail */}
            <div className="mt-4 grid grid-cols-2 gap-4">
              {[webkit, deepgram].map(r => r && (
                <div key={r.engine}>
                  <p className="text-xs font-medium mb-1 text-muted-foreground">{r.engine} — Medical Terms</p>
                  <div className="flex flex-wrap gap-1">
                    {r.medicalTermsFound.map(t => (
                      <span key={t} className="flex items-center gap-0.5 text-[10px] bg-green-50 text-green-700 px-1.5 py-0.5 rounded">
                        <CheckCircle className="h-2.5 w-2.5" />{t}
                      </span>
                    ))}
                    {r.medicalTermsMissed.map(t => (
                      <span key={t} className="flex items-center gap-0.5 text-[10px] bg-red-50 text-red-600 px-1.5 py-0.5 rounded">
                        <XCircle className="h-2.5 w-2.5" />{t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Transcripts */}
            <div className="mt-4 grid grid-cols-2 gap-4">
              {[webkit, deepgram].map(r => r && (
                <div key={r.engine}>
                  <p className="text-xs font-medium mb-1 text-muted-foreground">{r.engine} — Full Transcript</p>
                  <div className="rounded border border-border bg-muted/30 p-2 text-xs font-mono text-foreground max-h-32 overflow-y-auto">
                    {r.transcript}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Back link */}
        <div className="mt-4">
          <a href="http://localhost:3002" className="text-xs text-muted-foreground hover:text-primary underline">
            ← Back to ReferralWriter
          </a>
        </div>
      </div>
    </div>
  )
}
