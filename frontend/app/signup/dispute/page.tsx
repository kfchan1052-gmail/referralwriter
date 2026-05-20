"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertTriangle, ArrowLeft, Check } from "lucide-react"

export default function DisputePage() {
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const [formData, setFormData] = useState({
    yourName: "",
    yourEmail: "",
    yourPhone: "",
    ahpraNumber: "",
    disputedProfileName: "",
    disputeReason: "",
    additionalDetails: "",
  })

  const update = (field: string, value: string) =>
    setFormData(prev => ({ ...prev, [field]: value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setTimeout(() => {
      setIsSubmitting(false)
      setSubmitted(true)
    }, 1500)
  }

  if (submitted) {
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

        <main className="mx-auto max-w-xl px-4 py-16 sm:px-6 lg:px-8">
          <Card>
            <CardContent className="pt-8 pb-8 text-center">
              <div className="flex justify-center mb-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
                  <Check className="h-8 w-8 text-green-600" />
                </div>
              </div>
              <h2 className="text-xl font-semibold mb-2">Dispute Submitted</h2>
              <p className="text-muted-foreground mb-4 text-sm">
                Thank you for alerting us. Our team will review your dispute within 24–48 hours and contact you via email with an update.
              </p>
              <p className="text-sm text-muted-foreground mb-6">
                Reference number:{" "}
                <span className="font-mono font-medium">DSP-{Date.now().toString().slice(-8)}</span>
              </p>
              <Link href="/landing">
                <Button>Return to Homepage</Button>
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    )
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

      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <Button variant="ghost" size="sm" className="mb-6" onClick={() => router.push("/signup/match")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Go Back
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <CardTitle>Dispute Health Profile Ownership</CardTitle>
            </div>
            <CardDescription>
              If you believe someone is impersonating your professional health profile on our platform, please complete this form.
              We take identity fraud very seriously and will investigate all claims promptly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">

              <div>
                <h3 className="text-sm font-medium mb-3">Your Information</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="yourName" className="text-xs text-muted-foreground">Your Full Name *</Label>
                    <Input id="yourName" required value={formData.yourName}
                      onChange={e => update("yourName", e.target.value)}
                      placeholder="Dr John Smith" autoComplete="off" />
                  </div>
                  <div>
                    <Label htmlFor="yourEmail" className="text-xs text-muted-foreground">Your Email Address *</Label>
                    <Input id="yourEmail" type="email" required value={formData.yourEmail}
                      onChange={e => update("yourEmail", e.target.value)}
                      placeholder="john.smith@email.com" autoComplete="off" />
                  </div>
                  <div>
                    <Label htmlFor="yourPhone" className="text-xs text-muted-foreground">Your Phone Number</Label>
                    <Input id="yourPhone" type="tel" value={formData.yourPhone}
                      onChange={e => update("yourPhone", e.target.value)}
                      placeholder="04XX XXX XXX" autoComplete="off" />
                  </div>
                  <div>
                    <Label htmlFor="ahpraNumber" className="text-xs text-muted-foreground">Your AHPRA Number *</Label>
                    <Input id="ahpraNumber" required value={formData.ahpraNumber}
                      onChange={e => update("ahpraNumber", e.target.value)}
                      placeholder="MED0001234567" autoComplete="off" />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium mb-3">Disputed Profile Information</h3>
                <div className="grid gap-4">
                  <div>
                    <Label htmlFor="disputedProfileName" className="text-xs text-muted-foreground">Name on the Disputed Profile *</Label>
                    <Input id="disputedProfileName" required value={formData.disputedProfileName}
                      onChange={e => update("disputedProfileName", e.target.value)}
                      placeholder="The name shown on the profile you are disputing" autoComplete="off" />
                  </div>
                  <div>
                    <Label htmlFor="disputeReason" className="text-xs text-muted-foreground">Reason for Dispute *</Label>
                    <Select value={formData.disputeReason} onValueChange={v => update("disputeReason", v)} required>
                      <SelectTrigger id="disputeReason">
                        <SelectValue placeholder="Select a reason" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="identity-theft">Someone is using my identity</SelectItem>
                        <SelectItem value="incorrect-info">Profile has incorrect information about me</SelectItem>
                        <SelectItem value="duplicate">Duplicate profile exists for me</SelectItem>
                        <SelectItem value="unauthorized">Profile was created without my authorisation</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="additionalDetails" className="text-xs text-muted-foreground">Additional Details *</Label>
                    <Textarea id="additionalDetails" required value={formData.additionalDetails}
                      onChange={e => update("additionalDetails", e.target.value)}
                      placeholder="Please provide any additional information that will help us verify your identity and investigate this dispute..."
                      className="min-h-[120px]" />
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">What happens next?</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Our team will review your dispute within 24–48 hours</li>
                  <li>We may contact you for additional verification documents</li>
                  <li>The disputed profile may be temporarily suspended during investigation</li>
                  <li>You will receive email updates on the status of your dispute</li>
                </ul>
              </div>

              <div className="flex gap-3">
                <Button type="button" variant="outline" onClick={() => router.push("/signup/match")}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting} className="flex-1">
                  {isSubmitting ? "Submitting…" : "Submit Dispute"}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          For urgent matters, please contact us directly at{" "}
          <a href="mailto:support@referralwriterai.com.au" className="underline hover:text-foreground">
            support@referralwriterai.com.au
          </a>
        </p>
      </main>
    </div>
  )
}
