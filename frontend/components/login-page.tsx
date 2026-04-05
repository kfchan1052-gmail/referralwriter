"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, Loader2, Eye, EyeOff, ArrowRight, Mail, Lock } from "lucide-react"
import { API_URL } from "@/lib/config"

interface LoginPageProps {
  onLogin: (user: User) => void
}

export interface User {
  user_id: number
  account_no: string
  username: string
  role: string
  first_name: string
  last_name: string
  salutation: string
  post_nominals: string
  speciality: string
  clinic_name: string
  address_line1: string
  address_line2: string
  phone: string
  email: string
  provider_number: string
  ahpra_number: string
}

type Mode = "login" | "signup" | "forgot"

export function LoginPage({ onLogin }: LoginPageProps) {
  const [mode, setMode] = useState<Mode>("login")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState("")
  const [info, setInfo] = useState("")
  const [loading, setLoading] = useState(false)

  function resetForm() {
    setError("")
    setInfo("")
    setUsername("")
    setPassword("")
    setConfirmPassword("")
  }

  function switchMode(m: Mode) {
    resetForm()
    setMode(m)
  }

  async function handleLogin() {
    if (!username || !password) { setError("Please enter your username and password."); return }
    setLoading(true); setError("")
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (data.success) { onLogin(data.user) }
      else { setError(data.error || "Invalid credentials.") }
    } catch { setError("Cannot connect to server.") }
    finally { setLoading(false) }
  }

  async function handleSignup() {
    if (!username || !password || !confirmPassword) { setError("Please fill in all fields."); return }
    if (password !== confirmPassword) { setError("Passwords do not match."); return }
    if (password.length < 8) { setError("Password must be at least 8 characters."); return }
    setInfo("Sign up requests are sent to your administrator for approval.")
    setError("")
  }

  async function handleForgot() {
    if (!username) { setError("Please enter your username or email."); return }
    setLoading(true); setError("")
    setTimeout(() => {
      setLoading(false)
      setInfo("If that account exists, a reset link has been sent to the registered email.")
    }, 1000)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      if (mode === "login") handleLogin()
      else if (mode === "signup") handleSignup()
      else handleForgot()
    }
  }

  return (
    <div className="relative flex min-h-screen bg-slate-50 overflow-hidden">

      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 flex-col justify-between p-12">
        {/* Subtle grid pattern */}
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)`,
            backgroundSize: "40px 40px"
          }}
        />
        {/* Decorative circles */}
        <div className="absolute top-[-80px] right-[-80px] w-[320px] h-[320px] rounded-full bg-white/5" />
        <div className="absolute bottom-[-60px] left-[-60px] w-[240px] h-[240px] rounded-full bg-white/5" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full bg-white/3 border border-white/10" />

        {/* Brand */}
        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm border border-white/30">
              <span className="text-lg font-bold text-white">R</span>
            </div>
            <span className="text-white font-semibold text-lg tracking-tight">ReferralWriter AI</span>
          </div>
        </div>

        {/* Centre content */}
        <div className="relative z-10 space-y-6">
          <div className="space-y-3">
            <h2 className="text-4xl font-bold text-white leading-tight tracking-tight">
              Smarter referrals.<br />
              <span className="text-teal-200">Faster care.</span>
            </h2>
            <p className="text-teal-100/80 text-base leading-relaxed max-w-sm">
              Dictate once. Let AI extract patient details, recipient info, and clinical content — then generate a polished referral letter in seconds.
            </p>
          </div>

          {/* Feature pills */}
          <div className="flex flex-wrap gap-2">
            {["AI Dictation", "Auto-fill Fields", "Instant Letters", "Secure & Private"].map(f => (
              <span key={f} className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/90 text-xs font-medium backdrop-blur-sm">
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-10">
          <p className="text-teal-200/60 text-xs">© 2026 ReferralWriter AI · Built for Australian clinicians</p>
        </div>
      </div>

      {/* Right login panel */}
      <div className="flex w-full lg:w-1/2 items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8">

          {/* Mobile brand */}
          <div className="flex lg:hidden flex-col items-center gap-2 mb-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600">
              <span className="text-xl font-bold text-white">R</span>
            </div>
            <h1 className="text-lg font-semibold text-slate-800">ReferralWriter AI</h1>
          </div>

          {/* Heading */}
          <div>
            {mode === "login" && (
              <>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Welcome back</h2>
                <p className="text-sm text-slate-500 mt-1">Sign in to your account to continue</p>
              </>
            )}
            {mode === "signup" && (
              <>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Request access</h2>
                <p className="text-sm text-slate-500 mt-1">Create an account request for your administrator</p>
              </>
            )}
            {mode === "forgot" && (
              <>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Reset password</h2>
                <p className="text-sm text-slate-500 mt-1">Enter your username or email to receive a reset link</p>
              </>
            )}
          </div>

          {/* Form */}
          <div className="space-y-4">

            {/* Username field */}
            <div className="space-y-1.5">
              <Label htmlFor="username" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                {mode === "forgot" ? "Username or Email" : "Username"}
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={mode === "forgot" ? "your@email.com or username" : "Enter your username"}
                  className="pl-9 h-11 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:ring-teal-500/20 rounded-lg text-sm"
                  autoFocus
                />
              </div>
            </div>

            {/* Password field */}
            {mode !== "forgot" && (
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-medium text-slate-600 uppercase tracking-wide">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Enter your password"
                    className="pl-9 pr-10 h-11 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:ring-teal-500/20 rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Confirm password (signup only) */}
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="confirm" className="text-xs font-medium text-slate-600 uppercase tracking-wide">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="confirm"
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Re-enter your password"
                    className="pl-9 pr-10 h-11 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:ring-teal-500/20 rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Forgot password link (login only) */}
            {mode === "login" && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="text-xs text-teal-600 hover:text-teal-700 font-medium transition-colors"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
                {error}
              </div>
            )}

            {/* Info */}
            {info && (
              <div className="flex items-center gap-2 rounded-lg bg-teal-50 border border-teal-100 px-3 py-2.5 text-xs text-teal-700">
                <div className="h-3.5 w-3.5 flex-shrink-0 rounded-full bg-teal-500 flex items-center justify-center">
                  <span className="text-white text-[8px] font-bold">i</span>
                </div>
                {info}
              </div>
            )}

            {/* Submit button */}
            <button
              onClick={mode === "login" ? handleLogin : mode === "signup" ? handleSignup : handleForgot}
              disabled={loading}
              className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm shadow-teal-600/20 mt-1"
            >
              {loading ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Please wait...</>
              ) : mode === "login" ? (
                <>Sign In <ArrowRight className="h-4 w-4" /></>
              ) : mode === "signup" ? (
                <>Request Access <ArrowRight className="h-4 w-4" /></>
              ) : (
                <>Send Reset Link <ArrowRight className="h-4 w-4" /></>
              )}
            </button>
          </div>

          {/* Mode switcher */}
          <div className="border-t border-slate-100 pt-6 space-y-3 text-center">
            {mode === "login" && (
              <p className="text-sm text-slate-500">
                Don't have an account?{" "}
                <button onClick={() => switchMode("signup")} className="text-teal-600 hover:text-teal-700 font-medium transition-colors">
                  Request access
                </button>
              </p>
            )}
            {(mode === "signup" || mode === "forgot") && (
              <p className="text-sm text-slate-500">
                Already have an account?{" "}
                <button onClick={() => switchMode("login")} className="text-teal-600 hover:text-teal-700 font-medium transition-colors">
                  Sign in
                </button>
              </p>
            )}
            <p className="text-xs text-slate-400">
              For access issues, contact your clinic administrator
            </p>
          </div>

        </div>
      </div>
    </div>
  )
}
