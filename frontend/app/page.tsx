"use client"

import { useRef, useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { onAuthStateChanged, signOut } from "firebase/auth"
import { firebaseAuth } from "@/lib/firebase"
import { fetchWithAuth } from "@/lib/api"
import { LetterProvider } from "@/lib/letter-context"
import { ControlPanel } from "@/components/control-panel"
import { LetterDraftPanel, type LetterDraftPanelRef } from "@/components/letter-draft-panel"
import { ThumbnailsPanel } from "@/components/thumbnails-panel"
import { EmailLetterPanel, type EmailLetterPanelRef } from "@/components/email-letter-panel"
import { AdminPanel } from "@/components/admin-panel"
import { type User } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { LogOut, Users, Loader2, ChevronDown, ChevronUp, Settings } from "lucide-react"
import { ScreenshotFile } from "@/components/screenshot-panel"
import { API_URL } from "@/lib/config"

export default function Home() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null)
        setChecking(false)
        setUser(null)
        setChecking(false)
        router.push("/landing")
        return
      }

      // Detect user switch: if a different email was active in this session, wipe everything first
      const lastEmail = sessionStorage.getItem("lastUserEmail")
      const currentEmail = firebaseUser.email ?? ""
      if (lastEmail && lastEmail !== currentEmail) {
        sessionStorage.clear()
        localStorage.clear()
        await signOut(firebaseAuth)
        router.push("/firebase-login")
        return
      }
      if (!lastEmail) {
        sessionStorage.setItem("lastUserEmail", currentEmail)
      }

      try {
        const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/profile/${firebaseUser.uid}`)
        const data = await res.json()
        if (data.success) {
          // Redirect to onboarding only if not complete AND user hasn't explicitly skipped
          if (!data.user.onboarding_complete && localStorage.getItem("onboarding_skipped") !== "true") {
            router.push("/onboarding")
            return
          }
          setUser(data.user)
        } else {
          // Profile not found — redirect to login
          await signOut(firebaseAuth)
          router.push("/firebase-login")
        }
      } catch {
        await signOut(firebaseAuth)
        router.push("/firebase-login")
      } finally {
        setChecking(false)
      }
    })

    return () => unsubscribe()
  }, [router])

  const handleLogout = useCallback(() => setUser(null), [])

  if (checking) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <LetterProvider user={user}>
      <AppContent user={user} onLogout={handleLogout} />
    </LetterProvider>
  )
}

function AppContent({ user, onLogout }: { user: User; onLogout: () => void }) {
  const letterDraftRef = useRef<LetterDraftPanelRef>(null)
  const emailPanelRef = useRef<EmailLetterPanelRef>(null)
  const router = useRouter()
  const [showAdmin, setShowAdmin] = useState(false)
  const [emailPanelOpen, setEmailPanelOpen] = useState(true)
  const [selectedScreenshots, setSelectedScreenshots] = useState<ScreenshotFile[]>([])

  const handleScreenshotSelectionChange = useCallback((files: ScreenshotFile[]) => {
    setSelectedScreenshots(files)
  }, [])

  async function handleLogout() {
    sessionStorage.clear()
    localStorage.clear()
    await signOut(firebaseAuth)
    onLogout()
    router.push("/firebase-login")
  }

  // 30-minute idle timeout — sign out automatically if no user activity
  const IDLE_MS = 30 * 60 * 1000
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const resetIdleTimer = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(handleLogout, IDLE_MS)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"]
    events.forEach(e => window.addEventListener(e, resetIdleTimer, { passive: true }))
    resetIdleTimer()
    return () => {
      events.forEach(e => window.removeEventListener(e, resetIdleTimer))
      if (idleTimer.current) clearTimeout(idleTimer.current)
    }
  }, [resetIdleTimer])

  return (
    <main className="flex h-screen flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <span className="text-sm font-bold text-primary-foreground">R</span>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">ReferralWriter BI</h1>
            <p className="text-xs text-muted-foreground">Medical Referral Letter Generator</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full overflow-hidden bg-primary/20 flex items-center justify-center flex-shrink-0">
              {user.profile_photo ? (
                <img src={user.profile_photo} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs font-semibold text-primary select-none">
                  {[user.first_name?.[0], user.last_name?.[0]].filter(Boolean).join("").toUpperCase() || "?"}
                </span>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-foreground">
                {[user.salutation, user.first_name, user.last_name].filter(Boolean).join(" ") || user.username}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {[user.account_no, user.speciality].filter(Boolean).join(" · ")}
              </p>
            </div>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Settings" onClick={() => router.push("/settings")}>
              <Settings className="h-3.5 w-3.5" />
            </Button>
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

        {/* Left: Control Panel */}
        <div className="w-[510px] flex-shrink-0 overflow-hidden">
          <ControlPanel />
        </div>

        {/* Right side: letter+email column + thumbnails */}
        <div className="flex flex-1 overflow-hidden">

          {/* Letter Draft + Email Panel — stacked in their own column */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-hidden">
              <LetterDraftPanel ref={letterDraftRef} />
            </div>

            {/* Email panel — constrained to letter preview width */}
            <div className="flex-shrink-0">
              <button
                onClick={() => setEmailPanelOpen(!emailPanelOpen)}
                className="w-full flex items-center justify-between px-4 py-2 bg-primary/10 border-t-2 border-primary hover:bg-primary/20 transition-colors"
                title={emailPanelOpen ? "Collapse email panel" : "Expand email panel"}
              >
                <span className="text-xs font-semibold text-primary uppercase tracking-wider">✉ Email Panel</span>
                {emailPanelOpen
                  ? <ChevronDown className="h-4 w-4 text-primary" />
                  : <ChevronUp className="h-4 w-4 text-primary" />
                }
              </button>
              <div
                className="overflow-hidden transition-all duration-300 ease-in-out"
                style={{ maxHeight: emailPanelOpen ? "400px" : "0px" }}
              >
                <EmailLetterPanel ref={emailPanelRef} screenshotAttachments={selectedScreenshots} />
              </div>
            </div>
          </div>

          {/* Thumbnails */}
          <div className="w-[135px] flex-shrink-0 overflow-hidden">
            <ThumbnailsPanel letterDraftRef={letterDraftRef} emailPanelRef={emailPanelRef} />
          </div>

        </div>
      </div>

      {showAdmin && (
        <AdminPanel currentUser={user} onClose={() => setShowAdmin(false)} />
      )}
    </main>
  )
}
