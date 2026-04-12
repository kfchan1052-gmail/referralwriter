"use client"

import { useSearchParams, useRouter } from "next/navigation"
import { Suspense, useState, useEffect } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, User, CreditCard, ChevronDown, ChevronUp } from "lucide-react"
import { API_URL } from "@/lib/config"

const SALUTATIONS = ["Dr", "Mr", "Mrs", "Ms", "Prof", "A/Prof"]

// ── Collapsible section wrapper ──────────────────────────────────────────────
function CollapsibleSection({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-lg border border-border bg-card">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-6 py-4 text-left"
      >
        <span className="text-sm font-semibold text-foreground">{title}</span>
        {open
          ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
          : <ChevronDown className="h-4 w-4 text-muted-foreground" />
        }
      </button>
      {open && (
        <div className="px-6 pb-6 flex flex-col gap-4 border-t border-border pt-4">
          {children}
        </div>
      )}
    </div>
  )
}

// ── User Settings Tab ─────────────────────────────────────────────────────────
function UserSettingsTab() {
  // Primary fields
  const [salutation, setSalutation]   = useState("")
  const [firstName, setFirstName]     = useState("")
  const [lastName, setLastName]       = useState("")
  const [email, setEmail]             = useState("")
  const [phone, setPhone]             = useState("")

  // Password
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword]         = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  // Professional Details
  const [postNominals, setPostNominals]   = useState("")
  const [speciality, setSpeciality]       = useState("")
  const [ahpraNumber, setAhpraNumber]     = useState("")
  const [providerNumber, setProviderNumber] = useState("")

  // Practice Details
  const [clinicName, setClinicName]       = useState("")
  const [addressLine1, setAddressLine1]   = useState("")
  const [addressLine2, setAddressLine2]   = useState("")

  const [loading, setLoading] = useState(true)
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "success" | "error">("idle")
  const [saveError, setSaveError] = useState("")

  // Pre-populate from logged-in user on mount
  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch(`${API_URL}/api/auth/me`, { credentials: "include" })
        const data = await res.json()
        if (data.success) {
          const u = data.user
          setSalutation(u.salutation   || "")
          setFirstName(u.first_name    || "")
          setLastName(u.last_name      || "")
          setEmail(u.email             || "")
          setPhone(u.phone             || "")
          setPostNominals(u.post_nominals   || "")
          setSpeciality(u.speciality        || "")
          setAhpraNumber(u.ahpra_number     || "")
          setProviderNumber(u.provider_number || "")
          setClinicName(u.clinic_name       || "")
          setAddressLine1(u.address_line1   || "")
          setAddressLine2(u.address_line2   || "")
        }
      } finally {
        setLoading(false)
      }
    }
    loadUser()
  }, [])

  async function handleSave() {
    if (newPassword && newPassword !== confirmPassword) {
      setSaveStatus("error")
      setSaveError("New passwords do not match.")
      return
    }
    setSaveStatus("saving")
    setSaveError("")
    try {
      const body: Record<string, string> = {
        salutation, first_name: firstName, last_name: lastName,
        email, phone,
        post_nominals: postNominals, speciality, ahpra_number: ahpraNumber,
        provider_number: providerNumber, clinic_name: clinicName,
        address_line1: addressLine1, address_line2: addressLine2,
      }
      if (newPassword) {
        body.current_password = currentPassword
        body.new_password = newPassword
      }
      const res = await fetch(`${API_URL}/api/auth/update-profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      })
      const result = await res.json()
      if (result.success) {
        setSaveStatus("success")
        setCurrentPassword(""); setNewPassword(""); setConfirmPassword("")
        setTimeout(() => setSaveStatus("idle"), 3000)
      } else {
        setSaveStatus("error")
        setSaveError(result.error || "Failed to save.")
      }
    } catch {
      setSaveStatus("error")
      setSaveError("Could not connect to server.")
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">

      {/* Primary fields */}
      <div className="rounded-lg border border-border bg-card p-6 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-foreground">Personal Details</h3>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs">Salutation</Label>
          <Select value={salutation} onValueChange={setSalutation}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select salutation" />
            </SelectTrigger>
            <SelectContent>
              {SALUTATIONS.map(s => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="firstName" className="text-xs">First Name</Label>
            <Input id="firstName" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="lastName" className="text-xs">Last Name</Label>
            <Input id="lastName" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settingsEmail" className="text-xs">Email Address</Label>
            <Input id="settingsEmail" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email address" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settingsPhone" className="text-xs">Phone Number</Label>
            <Input id="settingsPhone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone number" />
          </div>
        </div>
      </div>

      {/* Password change */}
      <div className="rounded-lg border border-border bg-card p-6 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-foreground">Change Password</h3>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="currentPassword" className="text-xs">Current Password</Label>
          <Input id="currentPassword" type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Current password" />
        </div>
        <Separator />
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="newPassword" className="text-xs">New Password</Label>
            <Input id="newPassword" type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPassword" className="text-xs">Confirm New Password</Label>
            <Input id="confirmPassword" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Confirm new password" />
          </div>
        </div>
      </div>

      {/* Professional Details — collapsible */}
      <CollapsibleSection title="Professional Details">
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="postNominals" className="text-xs">Post Nominals</Label>
            <Input id="postNominals" value={postNominals} onChange={e => setPostNominals(e.target.value)} placeholder="e.g. BDS MD FRACDS" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="speciality" className="text-xs">Speciality / Profession</Label>
            <Input id="speciality" value={speciality} onChange={e => setSpeciality(e.target.value)} placeholder="e.g. Dentist / Medical Doctor" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ahpraNumber" className="text-xs">AHPRA Number</Label>
            <Input id="ahpraNumber" value={ahpraNumber} onChange={e => setAhpraNumber(e.target.value)} placeholder="AHPRA registration number" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="providerNumber" className="text-xs">Provider Number</Label>
            <Input id="providerNumber" value={providerNumber} onChange={e => setProviderNumber(e.target.value)} placeholder="Medicare provider number" />
          </div>
        </div>
      </CollapsibleSection>

      {/* Practice Details — collapsible */}
      <CollapsibleSection title="Practice Details">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="clinicName" className="text-xs">Clinic / Practice Name</Label>
            <Input id="clinicName" value={clinicName} onChange={e => setClinicName(e.target.value)} placeholder="Clinic or practice name" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="addressLine1" className="text-xs">Address Line 1</Label>
            <Input id="addressLine1" value={addressLine1} onChange={e => setAddressLine1(e.target.value)} placeholder="Street address" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="addressLine2" className="text-xs">Address Line 2</Label>
            <Input id="addressLine2" value={addressLine2} onChange={e => setAddressLine2(e.target.value)} placeholder="Suburb, state, postcode" />
          </div>
        </div>
      </CollapsibleSection>

      {/* Save */}
      <div className="flex items-center gap-3 pt-2">
        <Button onClick={handleSave} disabled={saveStatus === "saving"}>
          {saveStatus === "saving" ? "Saving…" : "Save Changes"}
        </Button>
        {saveStatus === "success" && (
          <span className="text-xs text-green-600">Changes saved successfully.</span>
        )}
        {saveStatus === "error" && (
          <span className="text-xs text-red-500">{saveError}</span>
        )}
      </div>
    </div>
  )
}

// ── Subscription Tab ──────────────────────────────────────────────────────────
function SubscriptionTab() {
  return (
    <div className="rounded-lg border border-border bg-card p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Current Plan</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Your active subscription</p>
        </div>
        <span className="rounded-full bg-primary/10 text-primary text-xs font-semibold px-3 py-1">
          Pro Plan
        </span>
      </div>
      <Separator />
      <p className="text-sm text-muted-foreground">Manage your subscription here.</p>
    </div>
  )
}

// ── Page shell ────────────────────────────────────────────────────────────────
function SettingsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const activeTab = searchParams.get("tab") === "subscription" ? "subscription" : "user-settings"

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-6 py-3 flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={() => router.push("/")} className="h-7 px-2">
          <ArrowLeft className="mr-1 h-3.5 w-3.5" />
          <span className="text-xs">Back</span>
        </Button>
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary">
            <span className="text-sm font-bold text-primary-foreground">R</span>
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">ReferralWriter AI</h1>
            <p className="text-xs text-muted-foreground">Settings</p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-8">
        <h2 className="text-xl font-semibold text-foreground mb-6">Settings</h2>

        <Tabs defaultValue={activeTab}>
          <TabsList className="mb-6">
            <TabsTrigger value="user-settings" className="flex items-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              User Settings
            </TabsTrigger>
            <TabsTrigger value="subscription" className="flex items-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5" />
              Subscription
            </TabsTrigger>
          </TabsList>

          <TabsContent value="user-settings">
            <UserSettingsTab />
          </TabsContent>

          <TabsContent value="subscription">
            <SubscriptionTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}

export default function SettingsPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    }>
      <SettingsContent />
    </Suspense>
  )
}
