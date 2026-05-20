"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { AlertTriangle, Building2, DollarSign, FileWarning, Shield, Wifi, Check } from "lucide-react"

function ProgressDots({ step, total, routes }: { step: number; total: number; routes?: string[] }) {
  const router = useRouter()
  return (
    <div className="flex flex-col items-center gap-2 mb-8">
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

export default function SignupWarningPage() {
  const router = useRouter()
  const [signupData, setSignupData] = useState<Record<string, string>>({})

  useEffect(() => {
    const raw = sessionStorage.getItem("signupData")
    if (!raw) { router.push("/signup"); return }
    setSignupData(JSON.parse(raw))
  }, [router])

  const displayName = [signupData.salutation, signupData.firstName, signupData.lastName]
    .filter(Boolean).join(" ") || "you"

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex flex-col">
      <header className="border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/landing" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <span className="text-sm font-bold text-primary-foreground">R</span>
            </div>
            <span className="font-semibold text-lg">ReferralWriter BI</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl">
          <ProgressDots step={4} total={7} routes={["/signup", "/signup/match", "/signup/account"]} />

          <Card className="border-2 border-red-300 bg-red-50/50">
            <CardContent className="p-6">
              <div className="flex items-start gap-4 mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 flex-shrink-0">
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-red-700">Important legal notice</h2>
                  <p className="text-sm text-red-600">Please read carefully before proceeding</p>
                </div>
              </div>

              <div className="border-t border-red-200 my-4" />

              <p className="text-foreground mb-6">
                Impersonating a registered health practitioner is a <strong>serious criminal offence</strong> under
                Section 116 of the <em>Health Practitioner Regulation National Law</em>. This applies whether
                impersonation occurs in person, online, or through any digital platform.
              </p>

              <h3 className="text-sm font-semibold text-red-700 uppercase tracking-wide mb-4">
                Potential Consequences Include
              </h3>

              <div className="space-y-4 mb-6">
                {[
                  { icon: <Building2 className="h-4 w-4 text-red-600" />, title: "Up to 3 years imprisonment", sub: "Custodial sentence for serious or repeat offences" },
                  { icon: <DollarSign className="h-4 w-4 text-red-600" />, title: "Fines up to $60,000", sub: "Plus possible reimbursement of prosecution costs" },
                  { icon: <FileWarning className="h-4 w-4 text-red-600" />, title: "Permanent criminal record", sub: "Affecting future employment, registration, and travel" },
                  { icon: <Shield className="h-4 w-4 text-red-600" />, title: "AHPRA prosecution", sub: "The Australian Health Practitioner Regulation Agency actively investigates and prosecutes offenders" },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-100 flex-shrink-0">
                      {item.icon}
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{item.title}</p>
                      <p className="text-sm text-muted-foreground">{item.sub}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-lg bg-red-50 border border-red-200 p-4 mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <Shield className="h-5 w-5 text-red-700" />
                  <h4 className="font-semibold text-red-800">Our commitment to platform integrity</h4>
                </div>
                <p className="text-sm text-red-700 leading-relaxed">
                  We take impersonation of health care professionals on this platform extremely seriously.
                  Every confirmed instance will be reported to AHPRA, relevant law enforcement, and all
                  applicable regulatory authorities without exception.
                </p>
              </div>

              <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 mb-6">
                <Wifi className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-amber-800">
                  Your IP address has been recorded at the time of this session. This information may be
                  provided to law enforcement or AHPRA if fraudulent activity is suspected.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                <Button onClick={() => router.push("/signup/agreement")} className="w-full">
                  I confirm that I am the health care professional registering below
                </Button>
                <Link href="/landing" className="w-full">
                  <Button variant="outline" className="w-full">Cancel registration</Button>
                </Link>
              </div>

              {/* Registering-as summary */}
              {signupData.firstName && (
                <div className="mt-6 rounded-lg border border-border bg-background p-4">
                  <h4 className="text-sm font-medium text-muted-foreground mb-3">Registering as:</h4>
                  <p className="text-lg font-semibold">{displayName}</p>
                  {signupData.postNominals && (
                    <p className="text-sm text-muted-foreground">{signupData.postNominals}</p>
                  )}
                  {(signupData.speciality || signupData.ahpraNumber) && (
                    <div className="flex flex-col gap-1 pt-2 border-t border-border mt-2">
                      {signupData.speciality && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Speciality:</span>
                          <span>{signupData.speciality}</span>
                        </div>
                      )}
                      {signupData.ahpraNumber && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">AHPRA Number:</span>
                          <span>{signupData.ahpraNumber}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
