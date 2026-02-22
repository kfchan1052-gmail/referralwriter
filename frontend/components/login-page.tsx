"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, Loader2, LogIn } from "lucide-react"

const API_URL = "http://localhost:3003"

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

export function LoginPage({ onLogin }: LoginPageProps) {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    if (!username || !password) {
      setError("Please enter username and password.")
      return
    }
    setLoading(true)
    setError("")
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
      } else {
        setError(data.error || "Login failed.")
      }
    } catch {
      setError("Cannot connect to server. Is the backend running?")
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") handleLogin()
  }

  return (
    <div className="flex h-screen items-center justify-center bg-background">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 shadow-lg">
        {/* Logo */}
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary">
            <span className="text-xl font-bold text-primary-foreground">R</span>
          </div>
          <h1 className="text-lg font-semibold text-foreground">ReferralWriter AI</h1>
          <p className="text-xs text-muted-foreground">Medical Referral Letter Generator</p>
        </div>

        {/* Form */}
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="username" className="text-xs text-muted-foreground">Username</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter username"
              className="mt-1 h-9 text-sm"
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="password" className="text-xs text-muted-foreground">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Enter password"
              className="mt-1 h-9 text-sm"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="h-3 w-3 flex-shrink-0" />
              {error}
            </div>
          )}

          <Button onClick={handleLogin} disabled={loading} className="mt-1 h-9">
            {loading ? (
              <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
            ) : (
              <><LogIn className="mr-2 h-4 w-4" />Sign In</>
            )}
          </Button>
        </div>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          Contact your administrator for access
        </p>
      </div>
    </div>
  )
}
