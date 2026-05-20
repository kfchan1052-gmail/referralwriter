"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Check, ScrollText } from "lucide-react"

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

export default function SignupAgreementPage() {
  const router = useRouter()
  const [scrolledToBottom, setScrolledToBottom] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const raw = sessionStorage.getItem("signupData")
    if (!raw) router.push("/signup")
  }, [router])

  function handleScroll() {
    if (!scrollRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current
    if (scrollTop + clientHeight >= scrollHeight - 20) setScrolledToBottom(true)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <nav className="container mx-auto flex h-16 items-center px-4">
          <Link href="/landing" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <span className="text-sm font-bold text-primary-foreground">R</span>
            </div>
            <span className="text-lg font-semibold">ReferralWriter BI</span>
          </Link>
        </nav>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mx-auto max-w-3xl">
          <Card className="border-2">
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
                <ScrollText className="h-6 w-6 text-primary" />
              </div>
              <CardTitle className="text-2xl">User Agreement</CardTitle>
              <CardDescription>Please read and accept our terms to continue</CardDescription>
              <ProgressDots step={5} total={7} routes={["/signup", "/signup/match", "/signup/account", "/signup/warning"]} />
            </CardHeader>

            <CardContent className="space-y-6">
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="h-[400px] overflow-y-auto rounded-lg border bg-muted/30 p-6 text-sm leading-relaxed"
              >
                <h3 className="font-semibold text-lg mb-4">ReferralWriter BI Terms of Service</h3>
                <p className="text-muted-foreground mb-4">Last updated: May 2026</p>

                <h4 className="font-semibold mt-6 mb-2">1. Acceptance of Terms</h4>
                <p className="text-muted-foreground mb-4">
                  By accessing or using ReferralWriter BI (&quot;the Service&quot;), you agree to be bound by these Terms of Service.
                  If you do not agree to these terms, please do not use the Service. These terms apply to all users of the
                  Service, including healthcare professionals, administrators, and any other users.
                </p>

                <h4 className="font-semibold mt-6 mb-2">2. Description of Service</h4>
                <p className="text-muted-foreground mb-4">
                  ReferralWriter BI is an artificial intelligence-powered platform designed to assist healthcare professionals
                  in creating referral letters. The Service uses advanced language models to help draft, format, and manage
                  medical referral correspondence. The Service is intended as a productivity tool and does not replace
                  professional medical judgment.
                </p>

                <h4 className="font-semibold mt-6 mb-2">3. User Eligibility and Registration</h4>
                <p className="text-muted-foreground mb-4">
                  The Service is intended for use by registered healthcare professionals in Australia. By registering, you
                  confirm that you are a licensed healthcare professional and that all information provided during registration
                  is accurate and complete. You are responsible for maintaining the confidentiality of your account credentials.
                </p>

                <h4 className="font-semibold mt-6 mb-2">4. Professional Responsibility</h4>
                <p className="text-muted-foreground mb-4">
                  You acknowledge that all referral letters generated using the Service must be reviewed and approved by a
                  qualified healthcare professional before being sent. The Service provides AI-generated suggestions and drafts,
                  but the final responsibility for the accuracy, appropriateness, and clinical correctness of any referral
                  letter rests solely with the healthcare professional who sends it.
                </p>

                <h4 className="font-semibold mt-6 mb-2">5. Data Privacy and Security</h4>
                <p className="text-muted-foreground mb-4">
                  We take the privacy and security of patient information seriously. All data transmitted through the Service
                  is encrypted using industry-standard protocols. We comply with the Privacy Act 1988 (Cth), the Australian
                  Privacy Principles, and relevant health records legislation. Patient information is processed in accordance
                  with our Privacy Policy, which forms part of these Terms.
                </p>

                <h4 className="font-semibold mt-6 mb-2">6. Prohibited Uses</h4>
                <p className="text-muted-foreground mb-4">
                  You agree not to use the Service for any unlawful purpose or in any way that could damage, disable, or impair
                  the Service. You must not attempt to gain unauthorized access to any part of the Service, impersonate another
                  healthcare professional, or use the Service to generate false or misleading medical documentation.
                </p>

                <h4 className="font-semibold mt-6 mb-2">7. Intellectual Property</h4>
                <p className="text-muted-foreground mb-4">
                  The Service, including its software, design, and content, is owned by ReferralWriter BI Pty Ltd and is
                  protected by intellectual property laws. You retain ownership of any patient data you input into the Service.
                  Referral letters generated using the Service are owned by you upon creation.
                </p>

                <h4 className="font-semibold mt-6 mb-2">8. Limitation of Liability</h4>
                <p className="text-muted-foreground mb-4">
                  To the maximum extent permitted by law, ReferralWriter BI shall not be liable for any indirect, incidental,
                  special, consequential, or punitive damages arising from your use of the Service. Our total liability shall
                  not exceed the amount paid by you for the Service in the twelve months preceding the claim.
                </p>

                <h4 className="font-semibold mt-6 mb-2">9. Indemnification</h4>
                <p className="text-muted-foreground mb-4">
                  You agree to indemnify and hold harmless ReferralWriter BI, its officers, directors, employees, and agents
                  from any claims, damages, losses, or expenses arising from your use of the Service, your violation of these
                  Terms, or your violation of any rights of another party.
                </p>

                <h4 className="font-semibold mt-6 mb-2">10. Modifications to Terms</h4>
                <p className="text-muted-foreground mb-4">
                  We reserve the right to modify these Terms at any time. We will provide notice of significant changes through
                  the Service or via email. Your continued use of the Service after such modifications constitutes your
                  acceptance of the updated Terms.
                </p>

                <h4 className="font-semibold mt-6 mb-2">11. Termination</h4>
                <p className="text-muted-foreground mb-4">
                  We may terminate or suspend your access to the Service at any time, with or without cause, with or without
                  notice. Upon termination, your right to use the Service will immediately cease. Provisions of these Terms
                  that by their nature should survive termination shall survive.
                </p>

                <h4 className="font-semibold mt-6 mb-2">12. Governing Law</h4>
                <p className="text-muted-foreground mb-4">
                  These Terms shall be governed by and construed in accordance with the laws of the State of South Australia,
                  Australia. Any disputes arising from these Terms or the Service shall be subject to the exclusive jurisdiction
                  of the courts of South Australia.
                </p>

                <h4 className="font-semibold mt-6 mb-2">13. Contact Information</h4>
                <p className="text-muted-foreground mb-4">
                  If you have any questions about these Terms, please contact us at legal@referralwriterai.com.au or by mail at
                  ReferralWriter BI Pty Ltd, Level 10, 123 King William Street, Adelaide SA 5000, Australia.
                </p>

                <div className="mt-8 p-4 bg-primary/5 rounded-lg border border-primary/20">
                  <p className="text-sm font-medium text-center">
                    You have reached the end of the User Agreement.
                  </p>
                </div>
              </div>

              {!scrolledToBottom && (
                <p className="text-xs text-center text-muted-foreground">
                  Please scroll to the bottom to enable the accept button
                </p>
              )}

              <div className="flex flex-col gap-3 pt-2">
                <Button onClick={() => router.push("/signup/location")} disabled={!scrolledToBottom} className="w-full">
                  I Accept the User Agreement
                </Button>
                <Link href="/landing" className="w-full">
                  <Button variant="outline" className="w-full">Cancel registration</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
