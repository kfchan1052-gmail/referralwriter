"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { onAuthStateChanged } from "firebase/auth"
import { firebaseAuth } from "@/lib/firebase"
import { fetchWithAuth } from "@/lib/api"
import { API_URL } from "@/lib/config"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Loader2, MapPin } from "lucide-react"

export default function OnboardingPage() {
  const router = useRouter()
  const [authChecking, setAuthChecking] = useState(true)

  // ── Auth gate ───────────────────────────────────────────────────────────────
  useEffect(() => {
    const unsub = onAuthStateChanged(firebaseAuth, async (firebaseUser) => {
      if (!firebaseUser) {
        router.push("/firebase-login")
        return
      }
      // If already onboarded, go straight to main app
      try {
        const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/me`)
        const data = await res.json()
        if (data.success && data.user.onboarding_complete) {
          router.push("/")
          return
        }
      } catch { /* continue to onboarding */ }
      setAuthChecking(false)
    })
    return () => unsub()
  }, [router])

  // ── Form state ──────────────────────────────────────────────────────────────
  // Professional Details
  const [postNominals, setPostNominals]   = useState("")
  const [speciality, setSpeciality]       = useState("")
  const [ahpraNumber, setAhpraNumber]     = useState("")

  // Practice Location
  const [presetName, setPresetName]       = useState("")
  const [practiceName, setPracticeName]   = useState("")
  const [addressLine1, setAddressLine1]   = useState("")
  const [addressLine2, setAddressLine2]   = useState("")
  const [suburb, setSuburb]               = useState("")
  const [state, setState]                 = useState("")
  const [postCode, setPostCode]           = useState("")
  const [phone, setPhone]                 = useState("")
  const [fax, setFax]                     = useState("")
  const [email, setEmail]                 = useState("")
  const [providerNumber, setProviderNumber] = useState("")
  const [isSearchable, setIsSearchable]   = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState("")

  async function handleSubmit() {
    if (!speciality.trim()) { setError("Speciality / Profession is required."); return }
    if (!presetName.trim()) { setError("Preset Name is required."); return }
    if (!practiceName.trim()) { setError("Practice Name is required."); return }

    setSaving(true); setError("")
    try {
      // Create the first preset (also creates practitioner row + marks onboarding complete)
      const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/locations`, {
        method: "POST",
        body: JSON.stringify({
          preset_name: presetName.trim(),
          practice_name: practiceName.trim(),
          address_line1: addressLine1 || null,
          address_line2: addressLine2 || null,
          suburb: suburb || null,
          state: state || null,
          post_code: postCode || null,
          phone_no: phone || null,
          fax: fax || null,
          practice_email: email || null,
          is_default: true,
          is_searchable: isSearchable,
          // Professional details (saved to practitioner row)
          speciality: speciality.trim() || null,
          ahpra_number: ahpraNumber || null,
          post_nominals: postNominals || null,
        }),
      })
      const data = await res.json()
      if (!data.success) { setError(data.error || "Failed to save."); return }

      // Save provider_number + professional details to firebase_users profile
      if (providerNumber || postNominals || speciality || ahpraNumber) {
        await fetchWithAuth(`${API_URL}/api/firebase-auth/update-profile`, {
          method: "PUT",
          body: JSON.stringify({
            provider_number: providerNumber || null,
            post_nominals: postNominals || null,
            speciality: speciality || null,
            ahpra_number: ahpraNumber || null,
          }),
        })
      }

      localStorage.removeItem("onboarding_skipped")
      router.push("/")
    } catch {
      setError("Could not connect to server. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  if (authChecking) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-border bg-white px-6 py-3 flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
          <span className="text-sm font-bold text-primary-foreground">R</span>
        </div>
        <div>
          <h1 className="text-sm font-semibold text-foreground">ReferralWriter AI</h1>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-6 py-10">
        {/* Title */}
        <div className="mb-8 flex flex-col gap-1">
          <div className="flex items-center gap-2 text-primary mb-1">
            <MapPin className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">Setup</span>
          </div>
          <h2 className="text-2xl font-bold text-foreground">Welcome to ReferralWriter</h2>
          <p className="text-sm text-muted-foreground">
            Set up your first practice location to get started. You can add more locations later in Settings.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {/* ── Professional Details ─────────────────────────────────────── */}
          <div className="rounded-lg border border-border bg-white p-6 flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-foreground">Your Professional Details</h3>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ob-speciality" className="text-xs">
                Speciality / Profession <span className="text-red-400">*</span>
              </Label>
              <Input id="ob-speciality" value={speciality} onChange={e => setSpeciality(e.target.value)}
                placeholder="e.g. Dentist / General Practitioner" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-postnominals" className="text-xs">Post Nominals</Label>
                <Input id="ob-postnominals" value={postNominals} onChange={e => setPostNominals(e.target.value)}
                  placeholder="e.g. BDS MD FRACDS" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-ahpra" className="text-xs">AHPRA Number</Label>
                <Input id="ob-ahpra" value={ahpraNumber} onChange={e => setAhpraNumber(e.target.value)}
                  placeholder="AHPRA registration number" />
              </div>
            </div>
          </div>

          {/* ── First Practice Location ──────────────────────────────────── */}
          <div className="rounded-lg border border-border bg-white p-6 flex flex-col gap-4">
            <h3 className="text-sm font-semibold text-foreground">Your First Practice Location</h3>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ob-preset-name" className="text-xs">
                Preset Name <span className="text-red-400">*</span>
              </Label>
              <Input id="ob-preset-name" value={presetName} onChange={e => setPresetName(e.target.value)}
                placeholder='e.g. "Main Clinic"' />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ob-practice-name" className="text-xs">
                Practice Name <span className="text-red-400">*</span>
              </Label>
              <Input id="ob-practice-name" value={practiceName} onChange={e => setPracticeName(e.target.value)}
                placeholder="Clinic or practice name" />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ob-addr1" className="text-xs">Address Line 1</Label>
              <Input id="ob-addr1" value={addressLine1} onChange={e => setAddressLine1(e.target.value)}
                placeholder="Street address" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ob-addr2" className="text-xs">Address Line 2</Label>
              <Input id="ob-addr2" value={addressLine2} onChange={e => setAddressLine2(e.target.value)}
                placeholder="e.g. Suburb, State, Postcode" />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-suburb" className="text-xs">Suburb</Label>
                <Input id="ob-suburb" value={suburb} onChange={e => setSuburb(e.target.value)} placeholder="Suburb" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-state" className="text-xs">State</Label>
                <Input id="ob-state" value={state} onChange={e => setState(e.target.value)} placeholder="SA" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-postcode" className="text-xs">Postcode</Label>
                <Input id="ob-postcode" value={postCode} onChange={e => setPostCode(e.target.value)} placeholder="5000" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-phone" className="text-xs">Phone</Label>
                <Input id="ob-phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(08) 1234 5678" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-fax" className="text-xs">Fax</Label>
                <Input id="ob-fax" value={fax} onChange={e => setFax(e.target.value)} placeholder="Fax number" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-email" className="text-xs">Email</Label>
                <Input id="ob-email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="practice@email.com" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="ob-provider" className="text-xs">Provider Number</Label>
                <Input id="ob-provider" value={providerNumber} onChange={e => setProviderNumber(e.target.value)}
                  placeholder="Medicare provider number" />
              </div>
            </div>

            <Separator />

            {/* Searchable toggle */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-medium text-foreground">Make this location searchable</span>
                <span className="text-[11px] text-muted-foreground">
                  Allow other ReferralWriter users to find and address referral letters to you at this location
                </span>
              </div>
              <Switch
                checked={isSearchable}
                onCheckedChange={setIsSearchable}
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-500 px-1">{error}</p>
          )}

          {/* ── Actions ──────────────────────────────────────────────────── */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                localStorage.setItem("onboarding_skipped", "true")
                router.push("/")
              }}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Skip for now
            </button>
            <Button onClick={handleSubmit} disabled={saving} className="px-8">
              {saving ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Saving…</> : "Get Started"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
