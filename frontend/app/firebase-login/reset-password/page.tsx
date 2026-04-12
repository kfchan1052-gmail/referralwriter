"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { sendPasswordResetEmail, type AuthError } from "firebase/auth"
import { firebaseAuth } from "@/lib/firebase"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, ArrowLeft, CheckCircle, Loader2, Mail } from "lucide-react"

export default function ResetPasswordPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [sent, setSent] = useState(false)

  async function handleSendReset() {
    if (!email) { setError("Please enter your email address."); return }
    if (!/\S+@\S+\.\S+/.test(email)) { setError("Please enter a valid email address."); return }
    setLoading(true); setError("")
    try {
      await sendPasswordResetEmail(firebaseAuth, email)
      setSent(true)
    } catch (err) {
      const authErr = err as AuthError
      switch (authErr.code) {
        case "auth/user-not-found":
          setError("No account found with this email address.")
          break
        case "auth/invalid-email":
          setError("Please enter a valid email address.")
          break
        case "auth/too-many-requests":
          setError("Too many requests. Please wait a moment and try again.")
          break
        default:
          setError("Failed to send reset email. Please try again.")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen bg-slate-50 overflow-hidden">

      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 flex-col justify-between p-12">
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: `linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)`,
          backgroundSize: "40px 40px"
        }} />
        <div className="absolute top-[-80px] right-[-80px] w-[320px] h-[320px] rounded-full bg-white/5" />
        <div className="absolute bottom-[-60px] left-[-60px] w-[240px] h-[240px] rounded-full bg-white/5" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm border border-white/30">
            <span className="text-lg font-bold text-white">R</span>
          </div>
          <span className="text-white font-semibold text-lg tracking-tight">ReferralWriter AI</span>
        </div>

        <div className="relative z-10 space-y-3">
          <h2 className="text-4xl font-bold text-white leading-tight tracking-tight">
            Reset your<br />
            <span className="text-teal-200">password.</span>
          </h2>
          <p className="text-teal-100/80 text-base leading-relaxed max-w-sm">
            Enter your email address and we'll send you a link to reset your password.
          </p>
        </div>

        <div className="relative z-10">
          <p className="text-teal-200/60 text-xs">© 2026 ReferralWriter AI · Built for Australian clinicians</p>
        </div>
      </div>

      {/* Right: reset panel */}
      <div className="flex w-full lg:w-1/2 items-center justify-center p-6">
        <div className="w-full max-w-md py-8">

          {/* Mobile logo */}
          <div className="flex lg:hidden flex-col items-center gap-2 mb-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600">
              <span className="text-xl font-bold text-white">R</span>
            </div>
            <h1 className="text-lg font-semibold text-slate-800">ReferralWriter AI</h1>
          </div>

          {sent ? (
            // ── Success state ─────────────────────────────────────────────────
            <div className="space-y-6 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 border border-teal-200 mx-auto">
                <CheckCircle className="h-8 w-8 text-teal-600" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Check your inbox</h2>
                <p className="text-sm text-slate-500 mt-2">
                  Password reset email sent to <span className="font-medium text-slate-700">{email}</span>.
                  Please check your inbox (and spam folder).
                </p>
              </div>
              <button
                onClick={() => router.push("/firebase-login")}
                className="inline-flex items-center gap-2 text-sm text-teal-600 hover:text-teal-700 font-semibold transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Login
              </button>
            </div>
          ) : (
            // ── Form state ────────────────────────────────────────────────────
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Forgot password?</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Enter your account email and we&apos;ll send a reset link.
                </p>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                    Email Address<span className="text-red-400 ml-0.5">*</span>
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      id="reset-email"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleSendReset()}
                      placeholder="your@email.com"
                      className="pl-9 h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm"
                    />
                  </div>
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
                  </div>
                )}

                <button
                  onClick={handleSendReset}
                  disabled={loading}
                  className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  {loading
                    ? <><Loader2 className="h-4 w-4 animate-spin" />Sending...</>
                    : <>Send Reset Link <Mail className="h-4 w-4" /></>}
                </button>
              </div>

              <div className="border-t border-slate-100 pt-5 text-center">
                <button
                  onClick={() => router.push("/firebase-login")}
                  className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to Login
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
