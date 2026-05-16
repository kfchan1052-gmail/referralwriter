"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Check, User, HelpCircle, Lock, Loader2 } from "lucide-react"
import { API_URL } from "@/lib/config"

function ProgressDots({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex flex-col items-center gap-2 mb-8">
      <div className="flex items-center justify-center gap-2">
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
          <span key={n} className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                n < step
                  ? "bg-primary text-primary-foreground"
                  : n === step
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {n < step ? <Check className="h-3.5 w-3.5" /> : n}
            </span>
            {n < total && <span className={`h-1 w-5 rounded ${n < step ? "bg-primary" : "bg-muted"}`} />}
          </span>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Step {step} of {total}</p>
    </div>
  )
}

interface Practitioner {
  prac_id: number
  salutation: string
  first_name: string
  last_name: string
  speciality: string
  ahpra_no: string
  practice_name: string
  suburb: string
  post_code: string
}

interface SignupData {
  salutation: string
  firstName: string
  lastName: string
  postNominals: string
  speciality: string
  ahpraNumber: string
}

export default function SignupMatchPage() {
  const router = useRouter()
  const [matches, setMatches] = useState<Practitioner[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [signupData, setSignupData] = useState<SignupData | null>(null)

  useEffect(() => {
    const raw = sessionStorage.getItem("signupData")
    if (!raw) { router.push("/signup"); return }
    const data: SignupData = JSON.parse(raw)
    setSignupData(data)
    fetchMatches(data.firstName, data.lastName)
  }, [router])

  async function fetchMatches(firstName: string, lastName: string) {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: "20" })
      if (firstName) params.set("first_name", firstName)
      if (lastName) params.set("last_name", lastName)
      const res = await fetch(`${API_URL}/api/search/advanced?${params}`)
      const data = await res.json()
      // Advanced search returns one row per practice location — deduplicate to one card per practitioner
      const seen = new Set<number>()
      const unique = (data.data || []).filter((p: Practitioner) => {
        if (seen.has(p.prac_id)) return false
        seen.add(p.prac_id)
        return true
      })
      setMatches(unique)
    } catch {
      setMatches([])
    } finally {
      setLoading(false)
    }
  }

  function handleContinue(claimId: number | null) {
    if (signupData) {
      const updated = { ...signupData, selectedPersonaId: claimId }
      sessionStorage.setItem("signupData", JSON.stringify(updated))
    }
    router.push("/signup/account")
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

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <ProgressDots step={2} total={7} />

        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold tracking-tight mb-2">
            Are you any of these healthcare professionals?
          </h1>
          <p className="text-muted-foreground">
            We found some profiles in our database that may match your details. Select your profile if you see it below, or continue as a new user.
          </p>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : matches.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            No matching profiles found in our directory.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {matches.map((p) => (
              <Card
                key={p.prac_id}
                className={`cursor-pointer transition-all hover:border-primary/50 ${
                  selectedId === p.prac_id
                    ? "border-2 border-primary ring-2 ring-primary/20"
                    : "border-border"
                }`}
                onClick={() => setSelectedId(selectedId === p.prac_id ? null : p.prac_id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 flex-shrink-0">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm">
                          {[p.salutation, p.first_name, p.last_name].filter(Boolean).join(" ")}
                        </h3>
                        {selectedId === p.prac_id && (
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                            <Check className="h-3 w-3 text-primary-foreground" />
                          </div>
                        )}
                      </div>
                      {p.speciality && (
                        <p className="text-xs text-foreground mt-1">{p.speciality}</p>
                      )}
                      {p.ahpra_no && (
                        <p className="text-xs text-muted-foreground mt-0.5">AHPRA: {p.ahpra_no}</p>
                      )}
                      {(p.practice_name || p.suburb) && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {[p.practice_name, p.suburb]
                            .filter(Boolean)
                            .map((loc, i) => (
                              <span key={i} className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                {loc}
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <div className="mt-8 flex flex-col gap-4">
          {selectedId !== null ? (
            <Button className="w-full" size="lg" onClick={() => handleContinue(selectedId)}>
              Yes, this is me — link this profile
            </Button>
          ) : (
            <div className="text-center text-sm text-muted-foreground">Select a profile above, or continue below</div>
          )}

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">or</span>
            </div>
          </div>

          <Button variant="outline" className="w-full" size="lg" onClick={() => handleContinue(null)}>
            None of these are me — Continue as new user
          </Button>
        </div>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          By claiming a profile, you confirm that you are the healthcare professional listed.
          <br />We may require verification of your identity.
        </p>
      </main>
    </div>
  )
}
