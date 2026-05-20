"use client"

import { useState, Suspense } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  deleteUser,
  type AuthError,
} from "firebase/auth"
import { firebaseAuth } from "@/lib/firebase"
import { fetchWithAuth } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, Loader2, Eye, EyeOff, ArrowLeft, ArrowRight, Mail, Lock, User } from "lucide-react"
import { API_URL } from "@/lib/config"

// ── Shared field component (matches existing login page style) ────────────────
function Field({
  label, id, value, onChange, placeholder, type = "text", required = false, icon, autoComplete,
}: {
  label: string; id: string; value: string; onChange: (v: string) => void;
  placeholder?: string; type?: string; required?: boolean; icon?: React.ReactNode; autoComplete?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs font-medium text-slate-600 uppercase tracking-wide">
        {label}{required && <span className="text-red-400 ml-0.5">*</span>}
      </Label>
      <div className="relative">
        {icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</div>}
        <Input
          id={id} type={type} value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className={`h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm ${icon ? "pl-9" : "pl-3"}`}
        />
      </div>
    </div>
  )
}

// ── Map Firebase error codes to human-readable messages ───────────────────────
function firebaseErrorMessage(code: string, context: "signin" | "signup" = "signin"): string {
  switch (code) {
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "No account associated with this email. Sign up today!"
    case "auth/wrong-password":
    case "auth/invalid-credential":
    case "auth/too-many-requests":
      return "Invalid account details"
    case "auth/email-already-in-use":
      return context === "signup" ? "An account with this email already exists" : "Invalid account details"
    case "auth/weak-password":
      return "Password must be at least 6 characters"
    default:
      return "Invalid account details"
  }
}

// ── Sign In panel ─────────────────────────────────────────────────────────────
function SignInPanel({ onSwitch }: { onSwitch: () => void }) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleSignIn() {
    if (!email || !password) { setError("Please enter your email and password."); return }
    setLoading(true); setError("")
    try {
      const credential = await signInWithEmailAndPassword(firebaseAuth, email, password)
      const firebaseUser = credential.user
      const uid = firebaseUser.uid

      // Check if a local profile exists; auto-create if not
      const profileRes = await fetchWithAuth(`${API_URL}/api/firebase-auth/profile/${uid}`)
      if (profileRes.status === 404) {
        // Profile missing — sync it now
        await fetchWithAuth(`${API_URL}/api/firebase-auth/sync-user`, {
          method: "POST",
          body: JSON.stringify({
            firebase_uid: uid,
            email: firebaseUser.email,
            first_name: "",
            last_name: "",
          }),
        })
      } else {
        const profileData = await profileRes.json()
        if (!profileData.success) {
          setError(profileData.error || "Sign in failed.")
          setLoading(false)
          return
        }
      }

      sessionStorage.setItem("lastUserEmail", firebaseUser.email ?? "")
      router.push("/")
    } catch (err) {
      const authErr = err as AuthError
      setError(firebaseErrorMessage(authErr.code))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Welcome back</h2>
        <p className="text-sm text-slate-500 mt-1">Sign in with your Firebase account</p>
      </div>

      <div className="space-y-4">
        <Field label="Email" id="fb-email" value={email} onChange={setEmail}
          placeholder="your@email.com" required type="email" icon={<Mail className="h-4 w-4" />} autoComplete="off" />

        <div className="space-y-1.5">
          <Label htmlFor="fb-password" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
            Password<span className="text-red-400 ml-0.5">*</span>
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              id="fb-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSignIn()}
              placeholder="Enter your password"
              autoComplete="current-password"
              className="pl-9 pr-10 h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword(s => !s)}
              tabIndex={-1}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {/* Forgot Password link */}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => router.push("/firebase-login/reset-password")}
              className="text-xs text-teal-600 hover:text-teal-700 transition-colors"
            >
              Forgot password?
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
          </div>
        )}

        <button
          onClick={handleSignIn}
          disabled={loading}
          className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          {loading
            ? <><Loader2 className="h-4 w-4 animate-spin" />Signing in...</>
            : <>Sign In <ArrowRight className="h-4 w-4" /></>}
        </button>
      </div>

      <div className="border-t border-slate-100 pt-5 text-center">
        <p className="text-sm text-slate-500">
          Don&apos;t have an account?{" "}
          <a href="/signup" className="text-teal-600 hover:text-teal-700 font-semibold transition-colors">
            Sign up
          </a>
        </p>
      </div>
    </div>
  )
}

// ── Sign Up panel ─────────────────────────────────────────────────────────────
function SignUpPanel({ onSwitch }: { onSwitch: () => void }) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState(false)

  async function handleSignUp() {
    if (!email || !password || !confirm || !firstName || !lastName) {
      setError("Please fill in all required fields."); return
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError("Please enter a valid email address."); return
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters."); return
    }
    if (password !== confirm) {
      setError("Passwords do not match."); return
    }
    setLoading(true); setError("")
    let firebaseUser = null
    try {
      // 1. Create Firebase account
      const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password)
      firebaseUser = credential.user

      // 2. Sync user profile to our backend
      const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/sync-user`, {
        method: "POST",
        body: JSON.stringify({
          firebase_uid: firebaseUser.uid,
          email,
          first_name: firstName,
          last_name: lastName,
        }),
      })
      const data = await res.json()
      if (data.success) {
        setDone(true)
        setTimeout(() => router.push("/"), 2000)
      } else {
        // Sync failed — roll back Firebase user to keep both tables in sync
        await deleteUser(firebaseUser)
        setError(data.error || "Account setup failed. Please try again.")
      }
    } catch (err) {
      // If Firebase user was created but sync threw, attempt rollback
      if (firebaseUser) {
        try { await deleteUser(firebaseUser) } catch { /* best effort */ }
      }
      const authErr = err as AuthError
      setError(firebaseErrorMessage(authErr.code || "", "signup"))
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center py-8">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 border border-teal-200 mx-auto">
          <User className="h-7 w-7 text-teal-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Account created!</h2>
        <p className="text-sm text-slate-500">Redirecting you to the app…</p>
        <Loader2 className="h-5 w-5 animate-spin text-teal-600 mx-auto" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Create account</h2>
        <p className="text-sm text-slate-500 mt-1">Sign up with Firebase Authentication</p>
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First Name" id="fb-first" value={firstName} onChange={setFirstName}
            placeholder="First name" required icon={<User className="h-4 w-4" />} />
          <Field label="Last Name" id="fb-last" value={lastName} onChange={setLastName}
            placeholder="Last name" required />
        </div>

        <Field label="Email" id="fb-su-email" value={email} onChange={setEmail}
          placeholder="your@email.com" required type="email" icon={<Mail className="h-4 w-4" />} />

        <div className="space-y-1.5">
          <Label htmlFor="fb-su-password" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
            Password<span className="text-red-400 ml-0.5">*</span>
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input id="fb-su-password" type={showPassword ? "text" : "password"} value={password}
              onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters"
              className="pl-9 pr-10 h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm" />
            <button type="button" onClick={() => setShowPassword(s => !s)} tabIndex={-1}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="fb-su-confirm" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
            Confirm Password<span className="text-red-400 ml-0.5">*</span>
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input id="fb-su-confirm" type={showConfirm ? "text" : "password"} value={confirm}
              onChange={e => setConfirm(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSignUp()}
              placeholder="Repeat your password"
              className="pl-9 pr-10 h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm" />
            <button type="button" onClick={() => setShowConfirm(s => !s)} tabIndex={-1}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
          </div>
        )}

        <button
          onClick={handleSignUp}
          disabled={loading}
          className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          {loading
            ? <><Loader2 className="h-4 w-4 animate-spin" />Creating account...</>
            : <>Create Account <ArrowRight className="h-4 w-4" /></>}
        </button>
      </div>

      <div className="border-t border-slate-100 pt-5 text-center">
        <p className="text-sm text-slate-500">
          Already have an account?{" "}
          <a href="/firebase-login" className="text-teal-600 hover:text-teal-700 font-semibold transition-colors">
            Sign in
          </a>
        </p>
      </div>
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────
function DeletedBanner() {
  const searchParams = useSearchParams()
  if (!searchParams.get("deleted")) return null
  return (
    <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-xs text-green-700 mb-4">
      Your account has been successfully deleted.
    </div>
  )
}

export default function FirebaseLoginPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin")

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

        <Link href="/" className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm border border-white/30">
            <span className="text-lg font-bold text-white">R</span>
          </div>
          <span className="text-white font-semibold text-lg tracking-tight">ReferralWriter BI</span>
        </Link>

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
          <div className="flex flex-wrap gap-2">
            {["AI Dictation", "Auto-fill Fields", "Instant Letters", "Secure & Private"].map(f => (
              <span key={f} className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/90 text-xs font-medium backdrop-blur-sm">{f}</span>
            ))}
          </div>
          {/* Firebase badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 backdrop-blur-sm w-fit">
            <span className="text-[10px] font-semibold text-teal-200 uppercase tracking-wider">Powered by Firebase Auth</span>
          </div>
        </div>

        <div className="relative z-10">
          <p className="text-teal-200/60 text-xs">© 2026 ReferralWriter BI · Built for Australian clinicians</p>
        </div>
      </div>

      {/* Right: auth panel */}
      <div className="relative flex w-full lg:w-1/2 items-center justify-center p-6 overflow-y-auto">

        {/* Back arrow — desktop only, top-left aligned with left panel logo */}
        <Link
          href="/"
          className="absolute hidden lg:flex items-center gap-1.5 top-12 left-6 text-slate-400 hover:text-slate-600 transition-colors text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </Link>
        <div className="w-full max-w-md py-8">

          {/* Mobile logo */}
          <Link href="/" className="flex lg:hidden flex-col items-center gap-2 mb-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600">
              <span className="text-xl font-bold text-white">R</span>
            </div>
            <h1 className="text-lg font-semibold text-slate-800">ReferralWriter BI</h1>
          </Link>

          <Suspense>
            <DeletedBanner />
          </Suspense>
          {mode === "signin"
            ? <SignInPanel onSwitch={() => setMode("signup")} />
            : <SignUpPanel onSwitch={() => setMode("signin")} />
          }
        </div>
      </div>
    </div>
  )
}
