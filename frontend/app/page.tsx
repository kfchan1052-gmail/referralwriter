"use client"

import { useRef } from "react"
import { LetterProvider } from "@/lib/letter-context"
import { ControlPanel } from "@/components/control-panel"
import { LetterDraftPanel, type LetterDraftPanelRef } from "@/components/letter-draft-panel"
import { ThumbnailsPanel } from "@/components/thumbnails-panel"
import { EmailLetterPanel } from "@/components/email-letter-panel"

export default function Home() {
  return (
    <LetterProvider>
      <AppContent />
    </LetterProvider>
  )
}

function AppContent() {
  const letterDraftRef = useRef<LetterDraftPanelRef>(null)

  return (
    <main className="flex h-screen flex-col bg-background">
      {/* Top bar */}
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
        <p className="text-xs text-muted-foreground">
          Double-click the letter preview to edit inline
        </p>
      </header>

      {/* Three panel layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Control Panel */}
        <div className="w-[510px] flex-shrink-0 overflow-hidden">
          <ControlPanel />
        </div>

        {/* Middle: Letter Draft + Email */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-hidden">
            <LetterDraftPanel ref={letterDraftRef} />
          </div>
          <EmailLetterPanel />
        </div>

        {/* Right: Thumbnails */}
        <div className="w-[180px] flex-shrink-0 overflow-hidden">
          <ThumbnailsPanel letterDraftRef={letterDraftRef} />
        </div>
      </div>
    </main>
  )
}
