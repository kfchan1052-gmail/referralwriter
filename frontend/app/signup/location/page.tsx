"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertCircle, ArrowRight, Check, Loader2, SkipForward } from "lucide-react"
import { fetchWithAuth } from "@/lib/api"
import { API_URL } from "@/lib/config"
import { COLOR_SCHEMES, type ColorSchemeKey } from "@/lib/color-schemes"

const SCHEME_LABELS: Record<ColorSchemeKey, string> = {
  pink:     "Pink & White",
  navy:     "Navy Blue & Soft White",
  charcoal: "Charcoal & Mint",
  teal:     "Teal & White",
  green:    "Forest Green & Warm White",
  purple:   "Midnight Purple & Blush",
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

export default function SignupLocationPage() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [formData, setFormData] = useState({
    name: "",
    addressLine1: "",
    addressLine2: "",
    suburb: "",
    postCode: "",
    state: "",
    phone: "",
    email: "",
    website: "",
    providerNumber: "",
    colourScheme: "pink" as ColorSchemeKey,
  })

  useEffect(() => {
    const raw = sessionStorage.getItem("signupData")
    if (!raw) router.push("/signup")
  }, [router])

  const update = (field: string, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formData.name.trim()) { setError("Practice name is required."); return }
    setSaving(true); setError("")
    try {
      const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/locations`, {
        method: "POST",
        body: JSON.stringify({
          practice_name:  formData.name.trim(),
          address_line1:  formData.addressLine1 || null,
          address_line2:  formData.addressLine2 || null,
          suburb:         formData.suburb || null,
          state:          formData.state || null,
          post_code:      formData.postCode || null,
          phone_no:       formData.phone || null,
          practice_email: formData.email || null,
          website:        formData.website || null,
          colour_scheme:  formData.colourScheme,
          is_default:     true,
          is_searchable:  false,
        }),
      })
      const data = await res.json()
      if (!data.success) { setError(data.error || "Failed to save location."); return }
      // Backend marks onboarding_complete = true on first location creation
      router.push("/signup/signature")
    } catch {
      setError("Could not connect to server. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  function handleSkip() {
    router.push("/signup/signature")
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
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Add your practice location</CardTitle>
            <CardDescription>
              Add the details of a practice location where you work. You can add more locations later from Settings.
            </CardDescription>
            <ProgressDots step={6} total={7} routes={["/signup", "/signup/match", "/signup/account", "/signup/warning", "/signup/agreement"]} />
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Practice Name <span className="text-red-400">*</span></Label>
                <Input id="name" value={formData.name} onChange={(e) => update("name", e.target.value)}
                  placeholder="Full clinic or practice name" />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="addressLine1">Address Line 1</Label>
                  <Input id="addressLine1" value={formData.addressLine1}
                    onChange={(e) => update("addressLine1", e.target.value)} placeholder="Street address" />
                </div>
                <div>
                  <Label htmlFor="addressLine2">Address Line 2</Label>
                  <Input id="addressLine2" value={formData.addressLine2}
                    onChange={(e) => update("addressLine2", e.target.value)} placeholder="Suite, level, etc." />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="suburb">Suburb</Label>
                  <Input id="suburb" value={formData.suburb}
                    onChange={(e) => update("suburb", e.target.value)} placeholder="Suburb" />
                </div>
                <div>
                  <Label htmlFor="postCode">Postcode</Label>
                  <Input id="postCode" value={formData.postCode}
                    onChange={(e) => update("postCode", e.target.value)} placeholder="5000" />
                </div>
                <div>
                  <Label htmlFor="state">State</Label>
                  <Input id="state" value={formData.state}
                    onChange={(e) => update("state", e.target.value)} placeholder="SA" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" value={formData.phone}
                    onChange={(e) => update("phone", e.target.value)} placeholder="(08) 1234 5678" />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" type="email" value={formData.email}
                    onChange={(e) => update("email", e.target.value)} placeholder="practice@email.com" />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="website">Practice Website</Label>
                  <Input id="website" value={formData.website}
                    onChange={(e) => update("website", e.target.value)} placeholder="www.yourclinic.com.au" />
                </div>
                <div>
                  <Label htmlFor="providerNumber">Provider Number</Label>
                  <Input id="providerNumber" value={formData.providerNumber}
                    onChange={(e) => update("providerNumber", e.target.value)} placeholder="Provider number" />
                </div>
              </div>

              <div>
                <Label>Header / Footer Colour Scheme</Label>
                <Select value={formData.colourScheme}
                  onValueChange={(v) => update("colourScheme", v)}>
                  <SelectTrigger className="w-full sm:w-[280px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(COLOR_SCHEMES) as [ColorSchemeKey, typeof COLOR_SCHEMES[ColorSchemeKey]][]).map(([key, scheme]) => (
                      <SelectItem key={key} value={key}>
                        <div className="flex items-center gap-2">
                          <span className="inline-block w-3 h-3 rounded-sm flex-shrink-0"
                            style={{ backgroundColor: scheme.background, border: `1px solid ${scheme.accent}` }} />
                          <span>{SCHEME_LABELS[key]}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-600">
                  <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />{error}
                </div>
              )}

              <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:justify-between">
                <Button type="button" variant="outline" onClick={handleSkip} className="gap-2" disabled={saving}>
                  <SkipForward className="h-4 w-4" />Skip for now
                </Button>
                <Button type="submit" className="gap-2" disabled={saving}>
                  {saving
                    ? <><Loader2 className="h-4 w-4 animate-spin" />Saving...</>
                    : <>Save & Continue <ArrowRight className="h-4 w-4" /></>}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
