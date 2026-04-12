"use client"

import { useSearchParams, useRouter } from "next/navigation"
import { Suspense, useState, useEffect } from "react"
import {
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
  type AuthError,
} from "firebase/auth"
import { firebaseAuth } from "@/lib/firebase"
import { fetchWithAuth } from "@/lib/api"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, User, CreditCard, ChevronDown, ChevronUp, Eye, EyeOff } from "lucide-react"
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

// ── Status message helpers ────────────────────────────────────────────────────
function StatusMsg({ status, error, successText }: {
  status: "idle" | "saving" | "success" | "error"
  error: string
  successText: string
}) {
  if (status === "success") return <span className="text-xs text-green-600">{successText}</span>
  if (status === "error") return <span className="text-xs text-red-500">{error}</span>
  return null
}

function firebaseAuthError(code: string): string {
  switch (code) {
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Incorrect current password."
    case "auth/weak-password":
      return "New password must be at least 6 characters."
    case "auth/email-already-in-use":
      return "That email is already in use by another account."
    case "auth/invalid-email":
      return "Please enter a valid email address."
    case "auth/too-many-requests":
      return "Too many attempts. Please wait and try again."
    case "auth/requires-recent-login":
      return "Session expired. Please sign out and sign back in, then try again."
    default:
      return "An error occurred. Please try again."
  }
}

// ── Password field with toggle ────────────────────────────────────────────────
function PasswordInput({ id, value, onChange, placeholder, onEnter }: {
  id: string; value: string; onChange: (v: string) => void
  placeholder?: string; onEnter?: () => void
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => e.key === "Enter" && onEnter?.()}
        placeholder={placeholder}
        className="pr-9"
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setShow(s => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}

// ── User Settings Tab ─────────────────────────────────────────────────────────
function UserSettingsTab() {
  // ── Profile fields ──────────────────────────────────────────────────────────
  const [salutation, setSalutation]     = useState("")
  const [firstName, setFirstName]       = useState("")
  const [lastName, setLastName]         = useState("")
  const [phone, setPhone]               = useState("")
  const [postNominals, setPostNominals] = useState("")
  const [speciality, setSpeciality]     = useState("")
  const [ahpraNumber, setAhpraNumber]   = useState("")
  const [providerNumber, setProviderNumber] = useState("")
  const [clinicName, setClinicName]     = useState("")
  const [addressLine1, setAddressLine1] = useState("")
  const [addressLine2, setAddressLine2] = useState("")

  // Track original name to detect changes for Firebase displayName sync
  const [origFirstName, setOrigFirstName] = useState("")
  const [origLastName, setOrigLastName]   = useState("")

  // ── Email (read-only display; changed via Email Change section) ─────────────
  const [currentEmail, setCurrentEmail] = useState("")

  // ── Statuses ────────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true)
  const [saveStatus, setSaveStatus]   = useState<"idle" | "saving" | "success" | "error">("idle")
  const [saveError, setSaveError]     = useState("")

  // ── Password change ─────────────────────────────────────────────────────────
  const [currentPw, setCurrentPw]   = useState("")
  const [newPw, setNewPw]           = useState("")
  const [confirmPw, setConfirmPw]   = useState("")
  const [pwStatus, setPwStatus]     = useState<"idle" | "saving" | "success" | "error">("idle")
  const [pwError, setPwError]       = useState("")

  // ── Email change ────────────────────────────────────────────────────────────
  const [newEmail, setNewEmail]         = useState("")
  const [emailPw, setEmailPw]           = useState("")
  const [emailStatus, setEmailStatus]   = useState<"idle" | "saving" | "success" | "error">("idle")
  const [emailError, setEmailError]     = useState("")
  const [emailSentTo, setEmailSentTo]   = useState("")

  // ── Load profile ────────────────────────────────────────────────────────────
  useEffect(() => {
    async function loadUser() {
      const firebaseUser = firebaseAuth.currentUser
      if (!firebaseUser) { setLoading(false); return }
      try {
        const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/me`)
        const data = await res.json()
        if (data.success) {
          const u = data.user
          setSalutation(u.salutation        || "")
          setFirstName(u.first_name         || "")
          setLastName(u.last_name           || "")
          setOrigFirstName(u.first_name     || "")
          setOrigLastName(u.last_name       || "")
          setPhone(u.phone                  || "")
          setPostNominals(u.post_nominals   || "")
          setSpeciality(u.speciality        || "")
          setAhpraNumber(u.ahpra_number     || "")
          setProviderNumber(u.provider_number || "")
          setClinicName(u.clinic_name       || "")
          setAddressLine1(u.address_line1   || "")
          setAddressLine2(u.address_line2   || "")

          // Sync mismatch: if Firebase Auth email differs from local table, fix local
          const firebaseEmail = firebaseUser.email || ""
          const localEmail = u.email || ""
          if (firebaseEmail && firebaseEmail !== localEmail) {
            await fetchWithAuth(`${API_URL}/api/firebase-auth/update-profile`, {
              method: "PUT",
              body: JSON.stringify({ email: firebaseEmail }),
            })
            setCurrentEmail(firebaseEmail)
          } else {
            setCurrentEmail(localEmail || firebaseEmail)
          }
        }
      } finally {
        setLoading(false)
      }
    }
    loadUser()
  }, [])

  // ── Save profile ────────────────────────────────────────────────────────────
  async function handleSave() {
    setSaveStatus("saving"); setSaveError("")
    try {
      const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/update-profile`, {
        method: "PUT",
        body: JSON.stringify({
          salutation, first_name: firstName, last_name: lastName,
          phone, post_nominals: postNominals, speciality,
          ahpra_number: ahpraNumber, provider_number: providerNumber,
          clinic_name: clinicName, address_line1: addressLine1, address_line2: addressLine2,
        }),
      })
      const result = await res.json()
      if (!result.success) {
        setSaveStatus("error"); setSaveError(result.error || "Failed to save."); return
      }

      // Sync Firebase Auth displayName if name changed
      const firebaseUser = firebaseAuth.currentUser
      if (firebaseUser && (firstName !== origFirstName || lastName !== origLastName)) {
        const displayName = [firstName, lastName].filter(Boolean).join(" ")
        await updateProfile(firebaseUser, { displayName })
        setOrigFirstName(firstName)
        setOrigLastName(lastName)
      }

      setSaveStatus("success")
      setTimeout(() => setSaveStatus("idle"), 3000)
    } catch {
      setSaveStatus("error"); setSaveError("Could not connect to server.")
    }
  }

  // ── Change password ─────────────────────────────────────────────────────────
  async function handleChangePassword() {
    if (!newPw || !confirmPw || !currentPw) {
      setPwStatus("error"); setPwError("Please fill in all password fields."); return
    }
    if (newPw !== confirmPw) {
      setPwStatus("error"); setPwError("New passwords do not match."); return
    }
    if (newPw.length < 6) {
      setPwStatus("error"); setPwError("New password must be at least 6 characters."); return
    }
    const firebaseUser = firebaseAuth.currentUser
    if (!firebaseUser || !firebaseUser.email) {
      setPwStatus("error"); setPwError("No authenticated user found."); return
    }
    setPwStatus("saving"); setPwError("")
    try {
      const credential = EmailAuthProvider.credential(firebaseUser.email, currentPw)
      await reauthenticateWithCredential(firebaseUser, credential)
      await updatePassword(firebaseUser, newPw)
      setCurrentPw(""); setNewPw(""); setConfirmPw("")
      setPwStatus("success")
      setTimeout(() => setPwStatus("idle"), 4000)
    } catch (err) {
      const authErr = err as AuthError
      setPwStatus("error"); setPwError(firebaseAuthError(authErr.code))
    }
  }

  // ── Change email ────────────────────────────────────────────────────────────
  async function handleChangeEmail() {
    if (!newEmail) {
      setEmailStatus("error"); setEmailError("Please enter a new email address."); return
    }
    if (!/\S+@\S+\.\S+/.test(newEmail)) {
      setEmailStatus("error"); setEmailError("Please enter a valid email address."); return
    }
    if (!emailPw) {
      setEmailStatus("error"); setEmailError("Please enter your current password to confirm."); return
    }
    if (newEmail === currentEmail) {
      setEmailStatus("error"); setEmailError("New email is the same as your current email."); return
    }
    const firebaseUser = firebaseAuth.currentUser
    if (!firebaseUser || !firebaseUser.email) {
      setEmailStatus("error"); setEmailError("No authenticated user found."); return
    }
    setEmailStatus("saving"); setEmailError("")
    try {
      const credential = EmailAuthProvider.credential(firebaseUser.email, emailPw)
      await reauthenticateWithCredential(firebaseUser, credential)
      await verifyBeforeUpdateEmail(firebaseUser, newEmail)
      setEmailSentTo(newEmail)
      setNewEmail(""); setEmailPw("")
      setEmailStatus("success")
    } catch (err) {
      const authErr = err as AuthError
      setEmailStatus("error"); setEmailError(firebaseAuthError(authErr.code))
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

      {/* ── Personal Details ───────────────────────────────────────────────── */}
      <div className="rounded-lg border border-border bg-card p-6 flex flex-col gap-4">
        <h3 className="text-sm font-semibold text-foreground">Personal Details</h3>

        <div className="flex flex-col gap-1.5">
          <Label className="text-xs">Salutation</Label>
          <Select value={salutation} onValueChange={setSalutation}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Select salutation" />
            </SelectTrigger>
            <SelectContent>
              {SALUTATIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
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
          <div className="flex flex-col gap-1.5 col-span-2">
            <Label className="text-xs">Email Address</Label>
            <div className="h-9 flex items-center px-3 rounded-md border border-border bg-muted text-sm text-muted-foreground select-all">
              {currentEmail || "—"}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Email is managed via Firebase Authentication. Use the Email Change section below to update it.
            </p>
          </div>
          <div className="flex flex-col gap-1.5 col-span-2">
            <Label htmlFor="settingsPhone" className="text-xs">Phone Number</Label>
            <Input id="settingsPhone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone number" />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Button onClick={handleSave} disabled={saveStatus === "saving"} size="sm">
            {saveStatus === "saving" ? "Saving…" : "Save Changes"}
          </Button>
          <StatusMsg status={saveStatus} error={saveError} successText="Profile saved successfully." />
        </div>
      </div>

      {/* ── Change Password ────────────────────────────────────────────────── */}
      <div className="rounded-lg border border-border bg-card p-6 flex flex-col gap-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Change Password</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Your password is managed by Firebase Authentication.
          </p>
        </div>
        <Separator />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="currentPw" className="text-xs">Enter your current password to verify your identity before changing your password</Label>
          <PasswordInput id="currentPw" value={currentPw} onChange={setCurrentPw} placeholder="Current password" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="newPw" className="text-xs">New Password</Label>
            <PasswordInput id="newPw" value={newPw} onChange={setNewPw} placeholder="At least 6 characters" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPw" className="text-xs">Confirm New Password</Label>
            <PasswordInput id="confirmPw" value={confirmPw} onChange={setConfirmPw} placeholder="Repeat new password" onEnter={handleChangePassword} />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={handleChangePassword} disabled={pwStatus === "saving"} size="sm" variant="outline">
            {pwStatus === "saving" ? "Updating…" : "Change Password"}
          </Button>
          <StatusMsg status={pwStatus} error={pwError} successText="Password updated successfully." />
        </div>
      </div>

      {/* ── Change Email ───────────────────────────────────────────────────── */}
      <div className="rounded-lg border border-border bg-card p-6 flex flex-col gap-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Change Email Address</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            A verification link will be sent to the new address before any change takes effect.
          </p>
        </div>
        <Separator />
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs">Current Email</Label>
          <div className="h-9 flex items-center px-3 rounded-md border border-border bg-muted text-sm text-muted-foreground">
            {currentEmail || "—"}
          </div>
        </div>
        {emailStatus === "success" ? (
          <div className="rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-xs text-green-700">
            Verification email sent to <strong>{emailSentTo}</strong>. Please check your inbox and click
            the link to complete the email change.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="newEmail" className="text-xs">New Email Address</Label>
                <Input id="newEmail" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="new@email.com" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="emailPw" className="text-xs">Current Password (to confirm)</Label>
                <PasswordInput id="emailPw" value={emailPw} onChange={setEmailPw} placeholder="Your current password" onEnter={handleChangeEmail} />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button onClick={handleChangeEmail} disabled={emailStatus === "saving"} size="sm" variant="outline">
                {emailStatus === "saving" ? "Sending…" : "Change Email"}
              </Button>
              {emailStatus === "error" && (
                <span className="text-xs text-red-500">{emailError}</span>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Professional Details — collapsible ────────────────────────────── */}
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

      {/* ── Practice Details — collapsible ────────────────────────────────── */}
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
