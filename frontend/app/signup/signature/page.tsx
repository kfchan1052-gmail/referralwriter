"use client"

import { useRef, useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowRight, Check, Loader2, RotateCcw } from "lucide-react"
import { uploadSignatureToStorage } from "@/lib/upload-signature"
import { fetchWithAuth } from "@/lib/api"
import { API_URL } from "@/lib/config"

function ProgressDots({ step, total, routes }: { step: number; total: number; routes?: string[] }) {
  const router = useRouter()
  return (
    <div className="flex flex-col items-center gap-2 pt-4">
      <div className="flex items-center justify-center gap-2">
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
          const route = n < step ? routes?.[n - 1] : undefined
          return (
            <span key={n} className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                  n < step ? "bg-primary text-primary-foreground" : n === step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                } ${route ? "cursor-pointer hover:opacity-75 transition-opacity" : ""}`}
                onClick={() => route && router.push(route)}
              >
                {n < step ? <Check className="h-3.5 w-3.5" /> : n}
              </span>
              {n < total && <span className={`h-1 w-5 rounded ${n < step ? "bg-primary" : "bg-muted"}`} />}
            </span>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">Step {step} of {total}</p>
    </div>
  )
}

export default function SignupSignaturePage() {
  const router = useRouter()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    const raw = sessionStorage.getItem("signupData")
    if (!raw) router.push("/signup")
  }, [router])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.strokeStyle = "#1a1a1a"
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
  }, [])

  function getPos(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>, rect: DOMRect) {
    if ("touches" in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top }
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  function startDrawing(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    setIsDrawing(true)
    setHasSignature(true)
    const rect = canvas.getBoundingClientRect()
    const { x, y } = getPos(e, rect)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  function draw(e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) {
    if (!isDrawing) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    if ("touches" in e) e.preventDefault()
    const rect = canvas.getBoundingClientRect()
    const { x, y } = getPos(e, rect)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  function clearSignature() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
  }

  async function handleComplete() {
    setSaving(true); setError("")
    try {
      const canvas = canvasRef.current
      if (canvas && hasSignature) {
        const dataUrl = canvas.toDataURL("image/png")
        const downloadURL = await uploadSignatureToStorage(dataUrl)
        await fetchWithAuth(`${API_URL}/api/firebase-auth/signature`, {
          method: "POST",
          body: JSON.stringify({ signature_url: downloadURL }),
        })
      }
      // Clear wizard data and go to app
      sessionStorage.removeItem("signupData")
      router.push("/")
    } catch (err) {
      setError("Failed to save signature. You can add it later from Settings.")
    } finally {
      setSaving(false)
    }
  }

  function handleSkip() {
    sessionStorage.removeItem("signupData")
    router.push("/")
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      <header className="border-b border-border/40 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/landing" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
              <span className="text-lg font-bold text-primary-foreground">R</span>
            </div>
            <span className="text-lg font-semibold">ReferralWriter BI</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-lg px-4 py-12 sm:px-6 lg:px-8">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Add your signature</CardTitle>
            <CardDescription>
              Draw your signature below. This will appear on your referral letters.
            </CardDescription>
            <ProgressDots step={7} total={7} routes={["/signup", "/signup/match", "/signup/account", "/signup/warning", "/signup/agreement", "/signup/location"]} />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border-2 border-dashed border-border bg-muted/30 p-2">
              <canvas
                ref={canvasRef}
                width={400}
                height={200}
                className="w-full cursor-crosshair rounded bg-white touch-none"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={() => setIsDrawing(false)}
                onMouseLeave={() => setIsDrawing(false)}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={() => setIsDrawing(false)}
              />
            </div>

            <div className="flex justify-center">
              <Button type="button" variant="outline" size="sm" onClick={clearSignature} className="gap-2">
                <RotateCcw className="h-4 w-4" />Clear & Redraw
              </Button>
            </div>

            <div className="rounded-lg bg-muted/50 p-4">
              <p className="text-sm text-muted-foreground">
                This signature will appear at the bottom of your referral letters. You can update it any time from Settings → Profile.
              </p>
            </div>

            {error && (
              <p className="text-xs text-red-500 text-center">{error}</p>
            )}

            <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:justify-between">
              <Button type="button" variant="outline" onClick={handleSkip} disabled={saving}>
                Skip for now
              </Button>
              <Button onClick={handleComplete} className="gap-2" disabled={!hasSignature || saving}>
                {saving
                  ? <><Loader2 className="h-4 w-4 animate-spin" />Saving...</>
                  : <>Complete Setup <ArrowRight className="h-4 w-4" /></>}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
