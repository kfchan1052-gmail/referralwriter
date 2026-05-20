"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { ArrowRight, Check, Info, X } from "lucide-react"

const ALIAS_TABLE = [
  { specialty: "Cardiology",           aliases: "Cardiologist, Cardiology" },
  { specialty: "Dermatology",          aliases: "Dermatologist, Dermatology" },
  { specialty: "Endodontics",          aliases: "Endodontist, Endodontics" },
  { specialty: "General Dentistry",    aliases: "Dentist, Dentistry, Dental, Dentist / Medical Doctor, General Dentistry" },
  { specialty: "General Practice",     aliases: "General Practitioner, GP, General Practice" },
  { specialty: "Neurology",            aliases: "Neurologist, Neurology" },
  { specialty: "Oncology",             aliases: "Oncologist, Oncology" },
  { specialty: "Ophthalmology",        aliases: "Ophthalmologist, Ophthalmology" },
  { specialty: "Optometry",            aliases: "Optometrist, Optometry" },
  { specialty: "Oral Surgery",         aliases: "Oral Surgeon, Oral Surgery" },
  { specialty: "Orthodontics",         aliases: "Orthodontist, Orthodontics" },
  { specialty: "Orthopaedics",         aliases: "Orthopaedic Surgeon, Orthopaedics" },
  { specialty: "Paediatric Dentistry", aliases: "Paediatric Dentist, Paediatric Dentistry" },
  { specialty: "Periodontics",         aliases: "Periodontist, Periodontics" },
  { specialty: "Physiotherapy",        aliases: "Physiotherapist, Physiotherapy" },
  { specialty: "Podiatry",             aliases: "Podiatrist, Podiatry" },
]

// Runtime lookup only — translates the Select display value to the DB-stored practitioner term.
// Not used by the tooltip; ALIAS_TABLE is the source of truth for display.
const SPECIALITY_ALIASES: Record<string, string[]> = {
  "Cardiologist":         ["Cardiology", "Cardiologist"],
  "Dermatologist":        ["Dermatology", "Dermatologist"],
  "Endodontist":          ["Endodontics", "Endodontist"],
  "Dentist":              ["Dentist", "Dentistry", "General Dentistry", "Dental", "Dentist / Medical Doctor"],
  "General Practitioner": ["General Practitioner", "General Practice", "GP"],
  "Neurologist":          ["Neurologist", "Neurology"],
  "Oncologist":           ["Oncologist", "Oncology"],
  "Ophthalmologist":      ["Ophthalmologist", "Ophthalmology"],
  "Optometrist":          ["Optometrist", "Optometry"],
  "Oral Surgeon":         ["Oral Surgeon", "Oral Surgery"],
  "Orthodontist":         ["Orthodontist", "Orthodontics"],
  "Orthopaedic Surgeon":  ["Orthopaedic Surgeon", "Orthopaedics"],
  "Paediatric Dentist":   ["Paediatric Dentist", "Paediatric Dentistry"],
  "Periodontist":         ["Periodontist", "Periodontics"],
  "Physiotherapist":      ["Physiotherapist", "Physiotherapy"],
  "Podiatrist":           ["Podiatrist", "Podiatry"],
}

function SpecialtyAliasModal() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="p-0.5 text-muted-foreground hover:text-primary transition-colors"
        aria-label="View specialty aliases"
      >
        <Info className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-[500px] max-h-[80vh] flex flex-col">
            <div className="flex items-start justify-between px-5 py-4 border-b">
              <div>
                <p className="font-semibold text-sm">Specialty Search Aliases</p>
                <p className="text-xs text-muted-foreground mt-0.5">Any of these terms will match the correct specialty when searching</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="ml-4 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              <table className="w-full text-[12px] border-collapse">
                <thead className="sticky top-0">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold bg-muted text-muted-foreground text-[11px] uppercase tracking-wide">Practice Specialty</th>
                    <th className="text-left px-4 py-2 font-semibold bg-muted text-muted-foreground text-[11px] uppercase tracking-wide">Recognised Aliases</th>
                  </tr>
                </thead>
                <tbody>
                  {ALIAS_TABLE.map((row, i) => (
                    <tr key={row.specialty} className={i % 2 === 0 ? "bg-white" : "bg-muted/30"}>
                      <td className="px-4 py-2 font-medium whitespace-nowrap">{row.specialty}</td>
                      <td className="px-4 py-2 text-muted-foreground">{row.aliases}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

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

  useEffect(() => {
    const raw = sessionStorage.getItem("signupData")
    if (!raw) return
    try {
      const saved = JSON.parse(raw)
      setFormData({
        salutation:   saved.salutation   || "Dr",
        firstName:    saved.firstName    || "",
        lastName:     saved.lastName     || "",
        postNominals: saved.postNominals || "",
        speciality:   saved.speciality   || "",
        ahpraNumber:  saved.ahpraNumber  || "",
        speciality2:  saved.speciality2  || "",
        ahpraNumber2: saved.ahpraNumber2 || "",
      })
      if (saved.speciality2 || saved.ahpraNumber2) setShowSecondSpecialty(true)
    } catch { /* ignore malformed data */ }
  }, [])

  const update = (field: string, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const specialityVal = formData.speciality
    const resolvedSpeciality = Object.keys(SPECIALITY_ALIASES).find(key =>
      SPECIALITY_ALIASES[key].some(alias =>
        alias.toLowerCase() === specialityVal.toLowerCase()
      )
    ) || specialityVal
    sessionStorage.setItem("signupData", JSON.stringify({ ...formData, resolvedSpeciality }))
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
            <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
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
                    placeholder="First name" required autoComplete="off" />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input id="lastName" value={formData.lastName}
                    onChange={(e) => update("lastName", e.target.value)}
                    placeholder="Last name" required autoComplete="off" />
                </div>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="postNominals">Post Nominals</Label>
                  <Input id="postNominals" value={formData.postNominals}
                    onChange={(e) => update("postNominals", e.target.value)}
                    placeholder="e.g. BDS MD FRACDS" autoComplete="off" />
                  <p className="text-xs text-muted-foreground mt-1">Optional</p>
                </div>
                <div>
                  <div className="flex items-center gap-1 mb-1">
                    <Label htmlFor="speciality">Specialty</Label>
                    <SpecialtyAliasModal />
                  </div>
                  <Select value={formData.speciality} onValueChange={(v) => update("speciality", v)}>
                    <SelectTrigger id="speciality"><SelectValue placeholder="Select specialty" /></SelectTrigger>
                    <SelectContent>
                      {ALIAS_TABLE.map(row => (
                        <SelectItem key={row.specialty} value={row.specialty}>{row.specialty}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="ahpraNumber">AHPRA Number</Label>
                <Input id="ahpraNumber" value={formData.ahpraNumber}
                  onChange={(e) => update("ahpraNumber", e.target.value)}
                  placeholder="e.g. DEN0001234567" autoComplete="off" />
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
                      <div className="flex items-center gap-1 mb-1">
                        <Label>Specialty</Label>
                        <SpecialtyAliasModal />
                      </div>
                      <Select value={formData.speciality2} onValueChange={(v) => update("speciality2", v)}>
                        <SelectTrigger><SelectValue placeholder="Select specialty" /></SelectTrigger>
                        <SelectContent>
                          {ALIAS_TABLE.map(row => (
                            <SelectItem key={row.specialty} value={row.specialty}>{row.specialty}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="ahpraNumber2">AHPRA Number</Label>
                      <Input id="ahpraNumber2" value={formData.ahpraNumber2}
                        onChange={(e) => update("ahpraNumber2", e.target.value)}
                        placeholder="e.g. MED0001234567" autoComplete="off" />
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
