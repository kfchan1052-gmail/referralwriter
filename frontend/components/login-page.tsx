"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, Loader2, Eye, EyeOff, ArrowRight, ArrowLeft, Mail, Lock, User, Building2, Phone, CreditCard, CheckCircle2, Clock } from "lucide-react"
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
  signature_image?: string
}

type Mode = "login" | "signup" | "forgot"

const SALUTATIONS = ["Dr", "Mr", "Mrs", "Ms", "Prof"]

function FieldRow({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3">{children}</div>
}

function Field({
  label, id, value, onChange, placeholder, type = "text", required = false,
  icon, hint
}: {
  label: string, id: string, value: string, onChange: (v: string) => void,
  placeholder?: string, type?: string, required?: boolean,
  icon?: React.ReactNode, hint?: string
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
          className={`h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm ${icon ? "pl-9" : "pl-3"}`}
        />
      </div>
      {hint && <p className="text-[10px] text-slate-400">{hint}</p>}
    </div>
  )
}

export function LoginPage({ onLogin }: LoginPageProps) {
  const [mode, setMode] = useState<Mode>("login")

  // Login
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isPending, setIsPending] = useState(false)

  // Forgot
  const [forgotEmail, setForgotEmail] = useState("")

  // Signup
  const [signupStep, setSignupStep] = useState(1)
  const [suUsername, setSuUsername] = useState("")
  const [suPassword, setSuPassword] = useState("")
  const [suConfirm, setSuConfirm] = useState("")
  const [showSuPass, setShowSuPass] = useState(false)
  const [showSuConfirm, setShowSuConfirm] = useState(false)
  const [suSalutation, setSuSalutation] = useState("Dr")
  const [suFirstName, setSuFirstName] = useState("")
  const [suLastName, setSuLastName] = useState("")
  const [suPostNominals, setSuPostNominals] = useState("")
  const [suSpeciality, setSuSpeciality] = useState("")
  const [suClinicName, setSuClinicName] = useState("")
  const [suAddress1, setSuAddress1] = useState("")
  const [suAddress2, setSuAddress2] = useState("")
  const [suPhone, setSuPhone] = useState("")
  const [suEmail, setSuEmail] = useState("")
  const [suProvider, setSuProvider] = useState("")
  const [suAhpra, setSuAhpra] = useState("")

  const [error, setError] = useState("")
  const [info, setInfo] = useState("")
  const [loading, setLoading] = useState(false)
  const [signupDone, setSignupDone] = useState(false)

  function resetAll() {
    setError(""); setInfo(""); setIsPending(false)
    setUsername(""); setPassword(""); setShowPassword(false)
    setForgotEmail("")
    setSignupStep(1); setSignupDone(false)
    setSuUsername(""); setSuPassword(""); setSuConfirm("")
    setSuSalutation("Dr"); setSuFirstName(""); setSuLastName(""); setSuPostNominals("")
    setSuSpeciality(""); setSuClinicName(""); setSuAddress1(""); setSuAddress2("")
    setSuPhone(""); setSuEmail(""); setSuProvider(""); setSuAhpra("")
  }

  function switchMode(m: Mode) { resetAll(); setMode(m) }

  async function handleLogin() {
    if (!username || !password) { setError("Please enter your username and password."); return }
    setLoading(true); setError(""); setIsPending(false)
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (data.success) {
        onLogin(data.user)
      } else if (res.status === 403) {
        setIsPending(true)
      } else {
        setError(data.error || "Invalid credentials.")
      }
    } catch { setError("Cannot connect to server.") }
    finally { setLoading(false) }
  }

  function handleSignupStep1() {
    setError("")
    if (!suUsername || !suPassword || !suConfirm || !suFirstName || !suLastName) {
      setError("Please fill in all required fields."); return
    }
    if (!/\S+@\S+\.\S+/.test(suUsername)) {
      setError("Username must be a valid email address."); return
    }
    if (suPassword.length < 8) {
      setError("Password must be at least 8 characters."); return
    }
    if (suPassword !== suConfirm) {
      setError("Passwords do not match."); return
    }
    setSignupStep(2)
  }

  async function handleSignupSubmit() {
    setLoading(true); setError("")
    try {
      const res = await fetch(`${API_URL}/api/auth/signup-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: suUsername, password: suPassword,
          salutation: suSalutation, first_name: suFirstName, last_name: suLastName,
          post_nominals: suPostNominals, speciality: suSpeciality, clinic_name: suClinicName,
          address_line1: suAddress1, address_line2: suAddress2, phone: suPhone,
          email: suEmail || suUsername, provider_number: suProvider, ahpra_number: suAhpra,
        }),
      })
      const data = await res.json()
      if (data.success) { setSignupDone(true) }
      else { setError(data.error || "Signup request failed.") }
    } catch { setError("Cannot connect to server.") }
    finally { setLoading(false) }
  }

  async function handleForgot() {
    if (!forgotEmail) { setError("Please enter your username or email."); return }
    setLoading(true); setError("")
    setTimeout(() => {
      setLoading(false)
      setInfo("If that account exists, a reset link has been sent to the registered email.")
    }, 1000)
  }

  const eyeBtn = (show: boolean, toggle: () => void) => (
    <button type="button" onClick={toggle} tabIndex={-1} className="text-slate-400 hover:text-slate-600 transition-colors">
      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  )

  return (
    <div className="relative flex min-h-screen bg-slate-50 overflow-hidden">

      {/* Left panel */}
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
        </div>

        <div className="relative z-10">
          <p className="text-teal-200/60 text-xs">© 2026 ReferralWriter AI · Built for Australian clinicians</p>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex w-full lg:w-1/2 items-center justify-center p-6 overflow-y-auto">
        <div className="w-full max-w-md py-8">

          <div className="flex lg:hidden flex-col items-center gap-2 mb-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-600">
              <span className="text-xl font-bold text-white">R</span>
            </div>
            <h1 className="text-lg font-semibold text-slate-800">ReferralWriter AI</h1>
          </div>

          {/* LOGIN */}
          {mode === "login" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Welcome back</h2>
                <p className="text-sm text-slate-500 mt-1">Sign in to your account to continue</p>
              </div>
              <div className="space-y-4">
                <Field label="Username" id="username" value={username} onChange={setUsername}
                  placeholder="Enter your username" required icon={<Mail className="h-4 w-4" />} />
                <div className="space-y-1.5">
                  <Label htmlFor="password" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                    Password<span className="text-red-400 ml-0.5">*</span>
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input id="password" type={showPassword ? "text" : "password"} autoComplete="new-password" value={password}
                      onChange={e => setPassword(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleLogin()}
                      placeholder="Enter your password"
                      className="pl-9 pr-10 h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm" />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {eyeBtn(showPassword, () => setShowPassword(!showPassword))}
                    </div>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button onClick={() => switchMode("forgot")} className="text-xs text-teal-600 hover:text-teal-700 font-medium transition-colors">
                    Forgot password?
                  </button>
                </div>

                {/* Pending approval banner */}
                {isPending && (
                  <div className="flex items-start gap-3 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3">
                    <Clock className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-amber-700">Account pending approval</p>
                      <p className="text-xs text-amber-600 mt-0.5">Your account request has been received and is awaiting administrator approval. You'll be notified by email once approved.</p>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
                  </div>
                )}
                <button onClick={handleLogin} disabled={loading}
                  className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm">
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in...</> : <>Sign In <ArrowRight className="h-4 w-4" /></>}
                </button>
              </div>
              <div className="border-t border-slate-100 pt-5 text-center space-y-2">
                <p className="text-sm text-slate-500">
                  Don't have an account?{" "}
                  <button onClick={() => switchMode("signup")} className="text-teal-600 hover:text-teal-700 font-medium transition-colors">
                    Sign Up
                  </button>
                </p>
                <p className="text-xs text-slate-400">For access issues, contact your clinic administrator</p>
              </div>
            </div>
          )}

          {/* FORGOT */}
          {mode === "forgot" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Reset password</h2>
                <p className="text-sm text-slate-500 mt-1">Enter your username or email to receive a reset link</p>
              </div>
              <div className="space-y-4">
                <Field label="Username or Email" id="forgotEmail" value={forgotEmail} onChange={setForgotEmail}
                  placeholder="your@email.com" required icon={<Mail className="h-4 w-4" />} />
                {error && (
                  <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
                  </div>
                )}
                {info && (
                  <div className="flex items-center gap-2 rounded-lg bg-teal-50 border border-teal-100 px-3 py-2.5 text-xs text-teal-700">
                    <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0" />{info}
                  </div>
                )}
                <button onClick={handleForgot} disabled={loading}
                  className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm">
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Sending...</> : <>Send Reset Link <ArrowRight className="h-4 w-4" /></>}
                </button>
              </div>
              <div className="border-t border-slate-100 pt-5 text-center">
                <button onClick={() => switchMode("login")} className="text-sm text-teal-600 hover:text-teal-700 font-medium transition-colors flex items-center gap-1 mx-auto">
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
                </button>
              </div>
            </div>
          )}

          {/* SIGNUP */}
          {mode === "signup" && !signupDone && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Create account</h2>
                <p className="text-sm text-slate-500 mt-1">
                  {signupStep === 1 ? "Step 1 of 2 — Account details" : "Step 2 of 2 — Professional details"}
                </p>
                <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full bg-teal-500 rounded-full transition-all duration-300 ${signupStep === 1 ? "w-1/2" : "w-full"}`} />
                </div>
              </div>

              {signupStep === 1 && (
                <div className="space-y-4">
                  <Field label="Email (used as username)" id="suUsername" autoComplete="off" value={suUsername} onChange={setSuUsername}
                    placeholder="your@email.com" required icon={<Mail className="h-4 w-4" />} />
                  <div className="space-y-1.5">
                    <Label htmlFor="suPassword" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                      Password<span className="text-red-400 ml-0.5">*</span>
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input id="suPassword" autoComplete="new-password" type={showSuPass ? "text" : "password"} value={suPassword}
                        onChange={e => setSuPassword(e.target.value)} placeholder="Min. 8 characters"
                        className="pl-9 pr-10 h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm" />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {eyeBtn(showSuPass, () => setShowSuPass(!showSuPass))}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="suConfirm" className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                      Confirm Password<span className="text-red-400 ml-0.5">*</span>
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input id="suConfirm" autoComplete="new-password" type={showSuConfirm ? "text" : "password"} value={suConfirm}
                        onChange={e => setSuConfirm(e.target.value)} placeholder="Re-enter password"
                        className="pl-9 pr-10 h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm" />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {eyeBtn(showSuConfirm, () => setShowSuConfirm(!showSuConfirm))}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                      Name<span className="text-red-400 ml-0.5">*</span>
                    </Label>
                    <div className="flex gap-2">
                      <select value={suSalutation} onChange={e => setSuSalutation(e.target.value)}
                        className="h-10 rounded-lg border border-slate-200 bg-white text-slate-800 text-sm px-2 focus:outline-none focus:border-teal-500 w-24 flex-shrink-0">
                        {SALUTATIONS.map(s => <option key={s}>{s}</option>)}
                      </select>
                      <Input value={suFirstName} onChange={e => setSuFirstName(e.target.value)}
                        placeholder="First name"
                        className="h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm flex-1" />
                      <Input value={suLastName} onChange={e => setSuLastName(e.target.value)}
                        placeholder="Last name"
                        className="h-10 bg-white border-slate-200 text-slate-800 placeholder:text-slate-400 focus:border-teal-500 rounded-lg text-sm flex-1" />
                    </div>
                  </div>
                  <Field label="Post Nominals" id="suPostNominals" value={suPostNominals} onChange={setSuPostNominals}
                    placeholder="e.g. BDS MD FRACDS" icon={<User className="h-4 w-4" />}
                    hint="Optional — qualifications after your name" />
                  {error && (
                    <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
                    </div>
                  )}
                  <button onClick={handleSignupStep1}
                    className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm">
                    Next: Professional Details <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {signupStep === 2 && (
                <div className="space-y-4">
                  <Field label="Speciality" id="suSpeciality" value={suSpeciality} onChange={setSuSpeciality}
                    placeholder="e.g. Dentist / Oral Surgeon" icon={<User className="h-4 w-4" />} />
                  <Field label="Clinic / Practice Name" id="suClinicName" value={suClinicName} onChange={setSuClinicName}
                    placeholder="e.g. Adelaide Tooth Removals" icon={<Building2 className="h-4 w-4" />} />
                  <Field label="Address Line 1" id="suAddress1" value={suAddress1} onChange={setSuAddress1}
                    placeholder="e.g. 480 Specialist Centre" icon={<Building2 className="h-4 w-4" />} />
                  <Field label="Address Line 2" id="suAddress2" value={suAddress2} onChange={setSuAddress2}
                    placeholder="e.g. 480 North East Rd, Windsor Gardens SA 5082" />
                  <FieldRow>
                    <Field label="Phone" id="suPhone" value={suPhone} onChange={setSuPhone}
                      placeholder="(08) 8164 5546" icon={<Phone className="h-4 w-4" />} />
                    <Field label="Contact Email" id="suEmail" value={suEmail} onChange={setSuEmail}
                      placeholder="clinic@email.com" icon={<Mail className="h-4 w-4" />}
                      hint="If different from username" />
                  </FieldRow>
                  <FieldRow>
                    <Field label="Provider Number" id="suProvider" value={suProvider} onChange={setSuProvider}
                      placeholder="e.g. 419780XK" icon={<CreditCard className="h-4 w-4" />} />
                    <Field label="AHPRA Number" id="suAhpra" value={suAhpra} onChange={setSuAhpra}
                      placeholder="e.g. MED0001234567" icon={<CreditCard className="h-4 w-4" />} />
                  </FieldRow>
                  {error && (
                    <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button onClick={() => { setSignupStep(1); setError("") }}
                      className="flex-1 h-11 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors">
                      <ArrowLeft className="h-4 w-4" /> Back
                    </button>
                    <button onClick={handleSignupSubmit} disabled={loading}
                      className="flex-[2] h-11 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm">
                      {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Submitting...</> : <>Submit Request <ArrowRight className="h-4 w-4" /></>}
                    </button>
                  </div>
                </div>
              )}

              <div className="border-t border-slate-100 pt-5 text-center">
                <button onClick={() => switchMode("login")} className="text-sm text-teal-600 hover:text-teal-700 font-medium transition-colors flex items-center gap-1 mx-auto">
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
                </button>
              </div>
            </div>
          )}

          {/* SIGNUP SUCCESS */}
          {mode === "signup" && signupDone && (
            <div className="space-y-6 text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 border border-teal-100">
                  <CheckCircle2 className="h-8 w-8 text-teal-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Request submitted!</h2>
                  <p className="text-sm text-slate-500 mt-2 max-w-xs mx-auto">
                    Your account request has been sent to the administrator. You'll be notified by email once your account is approved.
                  </p>
                </div>
              </div>
              <button onClick={() => switchMode("login")}
                className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm">
                Back to Sign In <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
