"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  createUserWithEmailAndPassword,
  deleteUser,
  type AuthError,
} from "firebase/auth"
import { firebaseAuth } from "@/lib/firebase"
import { fetchWithAuth } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2 } from "lucide-react"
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

function firebaseErrorMessage(code: string): string {
  switch (code) {
    case "auth/email-already-in-use": return "An account with this email already exists."
    case "auth/weak-password": return "Password must be at least 6 characters."
    case "auth/invalid-email": return "Please enter a valid email address."
    default: return "Account creation failed. Please try again."
  }
}

export default function SignupAccountPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [emailTaken, setEmailTaken] = useState(false)
  const [signupName, setSignupName] = useState({ salutation: "", firstName: "", lastName: "" })

  useEffect(() => {
    const raw = sessionStorage.getItem("signupData")
    if (!raw) { router.push("/signup"); return }
    const data = JSON.parse(raw)
    setSignupName({ salutation: data.salutation || "", firstName: data.firstName || "", lastName: data.lastName || "" })
  }, [router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email || !password || !confirm) { setError("Please fill in all fields."); return }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return }
    if (password !== confirm) { setError("Passwords do not match."); return }

    setLoading(true); setError("")
    let firebaseUser = null

    try {
      const raw = sessionStorage.getItem("signupData")
      const signupData = raw ? JSON.parse(raw) : {}

      // 1. Create Firebase account
      const credential = await createUserWithEmailAndPassword(firebaseAuth, email, password)
      firebaseUser = credential.user

      // 2. Sync user to our backend
      const syncRes = await fetchWithAuth(`${API_URL}/api/firebase-auth/sync-user`, {
        method: "POST",
        body: JSON.stringify({
          firebase_uid: firebaseUser.uid,
          email,
          first_name: signupData.firstName || "",
          last_name: signupData.lastName || "",
        }),
      })
      const syncData = await syncRes.json()
      if (!syncData.success) {
        await deleteUser(firebaseUser)
        setError(syncData.error || "Account setup failed. Please try again.")
        setLoading(false)
        return
      }

      // 3. Update professional details
      if (signupData.salutation || signupData.postNominals || signupData.speciality || signupData.ahpraNumber) {
        await fetchWithAuth(`${API_URL}/api/firebase-auth/update-profile`, {
          method: "PUT",
          body: JSON.stringify({
            salutation: signupData.salutation || null,
            first_name: signupData.firstName || null,
            last_name: signupData.lastName || null,
            post_nominals: signupData.postNominals || null,
            speciality: signupData.speciality || null,
            ahpra_number: signupData.ahpraNumber || null,
          }),
        })
      }

      router.push("/signup/warning")
    } catch (err) {
      if (firebaseUser) {
        try { await deleteUser(firebaseUser) } catch { /* best effort */ }
      }
      const authErr = err as AuthError
      if (authErr.code === "auth/email-already-in-use") setEmailTaken(true)
      setError(firebaseErrorMessage(authErr.code || ""))
    } finally {
      setLoading(false)
    }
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
            <CardTitle className="text-2xl">Create your account</CardTitle>
            <CardDescription>Set up your login credentials to complete registration</CardDescription>
            <ProgressDots step={3} total={7} routes={["/signup", "/signup/match"]} />
          </CardHeader>
          <CardContent>
            <div className="rounded-lg bg-muted/50 border border-border px-4 py-3 mb-4">
              <div className="flex gap-6">
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Salutation</p>
                  <p className="text-sm font-medium">{signupName.salutation || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">First Name</p>
                  <p className="text-sm font-medium">{signupName.firstName || "—"}</p>
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">Last Name</p>
                  <p className="text-sm font-medium">{signupName.lastName || "—"}</p>
                </div>
              </div>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" type="email" value={email}
                  onChange={(e) => { setEmail(e.target.value); setEmailTaken(false) }}
                  placeholder="you@example.com" required autoComplete="off" />
                <p className="text-xs text-muted-foreground mt-1">This will be your login email</p>
              </div>

              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input id="password" type={showPassword ? "text" : "password"} value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password" required className="pr-10" autoComplete="new-password" />
                  <button type="button" onClick={() => setShowPassword((s) => !s)} tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Must be at least 6 characters</p>
              </div>

              <div>
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative">
                  <Input id="confirmPassword" type={showConfirm ? "text" : "password"} value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Confirm your password" required className="pr-10" autoComplete="new-password" />
                  <button type="button" onClick={() => setShowConfirm((s) => !s)} tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                  <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
                </div>
              )}

              <div className="pt-4">
                <Button type="submit" className="w-full gap-2" disabled={loading || emailTaken}>
                  {loading
                    ? <><Loader2 className="h-4 w-4 animate-spin" />Creating account...</>
                    : <>Create Account <ArrowRight className="h-4 w-4" /></>}
                </Button>
              </div>
            </form>

            <Separator className="my-6" />

            <p className="text-center text-sm text-muted-foreground">
              Already a member?{" "}
              <Link href="/firebase-login" className="font-medium text-primary hover:underline">Sign in</Link>
            </p>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          By creating an account, you agree to our{" "}
          <Link href="#" className="underline hover:text-foreground">Terms of Service</Link>
          {" "}and{" "}
          <Link href="#" className="underline hover:text-foreground">Privacy Policy</Link>
        </p>
      </main>
    </div>
  )
}
