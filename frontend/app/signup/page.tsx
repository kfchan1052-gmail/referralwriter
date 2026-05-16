"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { ArrowRight } from "lucide-react"
import { SpecialtyCombobox } from "@/components/specialty-combobox"

function ProgressDots({ step, total }: { step: number; total: number }) {
  return (
    <div className="flex flex-col items-center gap-2 pt-4">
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
              {n}
            </span>
            {n < total && <span className={`h-1 w-5 rounded ${n < step ? "bg-primary" : "bg-muted"}`} />}
          </span>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Step {step} of {total}</p>
    </div>
  )
}

export default function SignUpStep1() {
  const router = useRouter()
  const [showSecondSpecialty, setShowSecondSpecialty] = useState(false)
  const [formData, setFormData] = useState({
    salutation: "Dr",
    firstName: "",
    lastName: "",
    postNominals: "",
    speciality: "",
    ahpraNumber: "",
    speciality2: "",
    ahpraNumber2: "",
  })

  const update = (field: string, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sessionStorage.setItem("signupData", JSON.stringify(formData))
    router.push("/signup/match")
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
            <CardTitle className="text-2xl">Tell us about yourself</CardTitle>
            <CardDescription>Enter your professional details to get started</CardDescription>
            <ProgressDots step={1} total={7} />
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label>Salutation</Label>
                  <Select value={formData.salutation} onValueChange={(v) => update("salutation", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Dr">Dr</SelectItem>
                      <SelectItem value="Mr">Mr</SelectItem>
                      <SelectItem value="Mrs">Mrs</SelectItem>
                      <SelectItem value="Ms">Ms</SelectItem>
                      <SelectItem value="Prof">Prof</SelectItem>
                      <SelectItem value="A/Prof">A/Prof</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input id="firstName" value={formData.firstName}
                    onChange={(e) => update("firstName", e.target.value)}
                    placeholder="First name" required />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input id="lastName" value={formData.lastName}
                    onChange={(e) => update("lastName", e.target.value)}
                    placeholder="Last name" required />
                </div>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="postNominals">Post Nominals</Label>
                  <Input id="postNominals" value={formData.postNominals}
                    onChange={(e) => update("postNominals", e.target.value)}
                    placeholder="e.g. BDS MD FRACDS" />
                  <p className="text-xs text-muted-foreground mt-1">Optional</p>
                </div>
                <div>
                  <Label htmlFor="speciality">Speciality</Label>
                  <SpecialtyCombobox
                    value={formData.speciality}
                    onValueChange={(v) => update("speciality", v)}
                    placeholder="Search specialties..."
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="ahpraNumber">AHPRA Number</Label>
                <Input id="ahpraNumber" value={formData.ahpraNumber}
                  onChange={(e) => update("ahpraNumber", e.target.value)}
                  placeholder="e.g. DEN0001234567" />
                <p className="text-xs text-muted-foreground mt-1">Optional — can be added later</p>
              </div>

              {!showSecondSpecialty ? (
                <button type="button" onClick={() => setShowSecondSpecialty(true)}
                  className="text-xs text-primary hover:underline">
                  + Add a second specialty
                </button>
              ) : (
                <div className="space-y-4 pt-2 border-t border-border/50">
                  <p className="text-xs text-muted-foreground pt-2">Second Specialty</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label>Speciality</Label>
                      <SpecialtyCombobox value={formData.speciality2}
                        onValueChange={(v) => update("speciality2", v)}
                        placeholder="Search specialties..." />
                    </div>
                    <div>
                      <Label htmlFor="ahpraNumber2">AHPRA Number</Label>
                      <Input id="ahpraNumber2" value={formData.ahpraNumber2}
                        onChange={(e) => update("ahpraNumber2", e.target.value)}
                        placeholder="e.g. MED0001234567" />
                    </div>
                  </div>
                  <button type="button"
                    onClick={() => { setShowSecondSpecialty(false); update("speciality2", ""); update("ahpraNumber2", "") }}
                    className="text-xs text-muted-foreground hover:text-foreground">
                    Remove second specialty
                  </button>
                </div>
              )}

              <div className="pt-4">
                <Button type="submit" className="w-full gap-2">
                  Continue <ArrowRight className="h-4 w-4" />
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
