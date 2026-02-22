"use client"

import { useRef, useState, useEffect } from "react"
import { LetterProvider } from "@/lib/letter-context"
import { ControlPanel } from "@/components/control-panel"
import { LetterDraftPanel, type LetterDraftPanelRef } from "@/components/letter-draft-panel"
import { ThumbnailsPanel } from "@/components/thumbnails-panel"
import { EmailLetterPanel } from "@/components/email-letter-panel"
import { LoginPage, type User } from "@/components/login-page"
import { AdminPanel } from "@/components/admin-panel"
import { Button } from "@/components/ui/button"
import { LogOut, Users, Loader2 } from "lucide-react"

const API_URL = "http://localhost:3003"

export default function Home() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    async function checkSession() {
      try {
        const res = await fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
        const data = await res.json()
        if (data.success) setUser(data.user)
      } catch {
        // Not logged in
      } finally {
        setChecking(false)
      }
    }
    checkSession()
  }, [])

  if (checking) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!user) {
    return <LoginPage onLogin={setUser} />
  }

  return (
    <LetterProvider user={user}>
      <AppContent user={user} onLogout={() => setUser(null)} />
    </LetterProvider>
  )
}

function AppContent({ user, onLogout }: { user: User; onLogout: () => void }) {
  const letterDraftRef = useRef<LetterDraftPanelRef>(null)
  const [showAdmin, setShowAdmin] = useState(false)

  async function handleLogout() {
    await fetch(`${API_URL}/api/auth/logout`, { method: "POST", credentials: "include" })
    onLogout()
  }

  return (
    <main className="flex h-screen flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <span className="text-sm font-bold text-primary-foreground">R</span>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">ReferralWriter AI</h1>
            <p className="text-xs text-muted-foreground">Medical Referral Letter Generator</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs font-medium text-foreground">
              {[user.salutation, user.first_name, user.last_name].filter(Boolean).join(" ") || user.username}
            </p>
            <p className="text-[11px] text-muted-foreground">{user.account_no} · {user.role}</p>
          </div>
          {user.role === "Admin" && (
            <Button variant="ghost" size="sm" onClick={() => setShowAdmin(true)} className="h-7 px-2">
              <Users className="mr-1 h-3 w-3" />
              <span className="text-xs">Users</span>
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={handleLogout} className="h-7 px-2">
            <LogOut className="mr-1 h-3 w-3" />
            <span className="text-xs">Sign Out</span>
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-[510px] flex-shrink-0 overflow-hidden">
          <ControlPanel />
        </div>
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-hidden">
            <LetterDraftPanel ref={letterDraftRef} />
          </div>
          <EmailLetterPanel />
        </div>
        <div className="w-[180px] flex-shrink-0 overflow-hidden">
          <ThumbnailsPanel letterDraftRef={letterDraftRef} />
        </div>
      </div>

      {showAdmin && (
        <AdminPanel currentUser={user} onClose={() => setShowAdmin(false)} />
      )}
    </main>
  )
}
