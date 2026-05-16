"use client"

import { useSearchParams, useRouter } from "next/navigation"
import { Suspense, useState, useEffect, useCallback, useRef } from "react"
import {
  reauthenticateWithCredential,
  EmailAuthProvider,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
  deleteUser,
  signOut,
  type AuthError,
} from "firebase/auth"
import { firebaseAuth } from "@/lib/firebase"
import { fetchWithAuth } from "@/lib/api"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ArrowLeft, User, CreditCard, ChevronDown, ChevronUp, Eye, EyeOff, MapPin, Pencil, Check, Trash2, Info, ExternalLink, Camera, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { API_URL } from "@/lib/config"
import { PresetModal } from "@/components/preset-modal"
import { type LocationPreset, fetchPresets, presetAddress, presetLabel } from "@/lib/presets"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SignaturePad } from "@/components/signature-pad"
import { uploadSignatureToStorage } from "@/lib/upload-signature"
import { uploadProfilePhoto } from "@/lib/upload-profile-photo"

const SALUTATIONS = ["Dr", "Mr", "Mrs", "Ms", "Prof", "A/Prof"]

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

// ── Profile Tab ───────────────────────────────────────────────────────────────
function ProfileTab() {
  const searchParams = useSearchParams()
  const [loading, setLoading]           = useState(true)
  const [editingInfo, setEditingInfo]   = useState(false)

  useEffect(() => {
    if (searchParams.get("edit") === "true") setEditingInfo(true)
  }, [searchParams])

  const [salutation, setSalutation]     = useState("")
  const [firstName, setFirstName]       = useState("")
  const [lastName, setLastName]         = useState("")
  const [origFirstName, setOrigFirstName] = useState("")
  const [origLastName, setOrigLastName]   = useState("")
  const [postNominals, setPostNominals] = useState("")
  const [speciality, setSpeciality]     = useState("")
  const [ahpraNumber, setAhpraNumber]   = useState("")
  const [phone, setPhone]               = useState("")

  const [signatureUrl, setSignatureUrl]         = useState("")
  const [signatureDataUrl, setSignatureDataUrl] = useState("")
  const [showSignaturePad, setShowSignaturePad] = useState(false)
  const [isSavingSignature, setIsSavingSignature] = useState(false)
  const [sigSaveStatus, setSigSaveStatus]       = useState<"idle" | "success" | "error">("idle")

  const [saveStatus, setSaveStatus] = useState<"idle" | "saving">("idle")

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        await firebaseAuth.authStateReady()
        const firebaseUser = firebaseAuth.currentUser
        if (!firebaseUser || cancelled) { setLoading(false); return }
        const token = await firebaseUser.getIdToken()
        const res = await fetch(`${API_URL}/api/firebase-auth/me`, {
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        if (data.success && !cancelled) {
          const u = data.user
          setSalutation(u.salutation        || "")
          setFirstName(u.first_name         || "")
          setLastName(u.last_name           || "")
          setOrigFirstName(u.first_name     || "")
          setOrigLastName(u.last_name       || "")
          setPostNominals(u.post_nominals   || "")
          setSpeciality(u.speciality        || "")
          setAhpraNumber(u.ahpra_number     || "")
          setPhone(u.phone                  || "")
          if (u.signature_image) {
            setSignatureUrl(u.signature_image)
            setSignatureDataUrl(u.signature_image)
          }
        }
      } catch { /* ignore */ } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  async function handleDone() {
    setSaveStatus("saving")
    try {
      const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/update-profile`, {
        method: "PUT",
        body: JSON.stringify({
          salutation, first_name: firstName, last_name: lastName, phone,
          post_nominals: postNominals, speciality, ahpra_number: ahpraNumber,
        }),
      })
      const result = await res.json()
      if (!result.success) {
        toast.error(result.error || "Failed to save profile.")
        setSaveStatus("idle")
        return
      }
      const firebaseUser = firebaseAuth.currentUser
      if (firebaseUser && (firstName !== origFirstName || lastName !== origLastName)) {
        await updateProfile(firebaseUser, {
          displayName: [firstName, lastName].filter(Boolean).join(" "),
        })
        setOrigFirstName(firstName)
        setOrigLastName(lastName)
      }
      toast.success("Profile saved successfully.")
      setSaveStatus("idle")
      setEditingInfo(false)
      setShowSignaturePad(false)
    } catch {
      toast.error("Could not connect to server.")
      setSaveStatus("idle")
    }
  }

  async function handleSaveSignature() {
    if (!signatureDataUrl) return
    setIsSavingSignature(true); setSigSaveStatus("idle")
    try {
      const url = await uploadSignatureToStorage(signatureDataUrl)
      await fetchWithAuth(`${API_URL}/api/firebase-auth/signature`, {
        method: "POST",
        body: JSON.stringify({ signature_image: url }),
      })
      setSignatureUrl(url)
      setSignatureDataUrl(url)
      setShowSignaturePad(false)
      setSigSaveStatus("success")
      setTimeout(() => setSigSaveStatus("idle"), 3000)
    } catch {
      setSigSaveStatus("error")
    } finally {
      setIsSavingSignature(false)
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

      {/* ── Your Information ───────────────────────────────────────────────── */}
      <div className="rounded-lg border border-border bg-card p-6 flex flex-col gap-4">

        {/* Card header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-foreground">Your Information</h3>
            {!editingInfo && (
              <p className="text-xs text-muted-foreground mt-0.5">
                This information appears on your referral letters as the sender.
              </p>
            )}
          </div>
          {editingInfo ? (
            <Button
              size="sm"
              variant="outline"
              onClick={handleDone}
              disabled={saveStatus === "saving"}
              className="flex-shrink-0 text-teal-600 border-teal-300 hover:bg-teal-50 hover:text-teal-700"
            >
              <Check className="mr-1.5 h-3 w-3" />
              {saveStatus === "saving" ? "Saving…" : "Done"}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditingInfo(true)}
              className="flex-shrink-0 text-teal-600 border-teal-300 hover:bg-teal-50 hover:text-teal-700"
            >
              <Pencil className="mr-1.5 h-3 w-3" />
              Edit
            </Button>
          )}
        </div>

        <Separator />

        {/* ── READ MODE ─────────────────────────────────────────────────────── */}
        {!editingInfo && (
          <>
            {/* Row 1: Salutation | First Name | Last Name */}
            <div className="flex gap-3">
              <div className="flex-shrink-0" style={{ width: "110px" }}>
                <p className="text-xs text-muted-foreground">Salutation</p>
                <p className="text-sm text-foreground mt-0.5">{salutation || "—"}</p>
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">First Name</p>
                <p className="text-sm text-foreground mt-0.5">{firstName || "—"}</p>
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground">Last Name</p>
                <p className="text-sm text-foreground mt-0.5">{lastName || "—"}</p>
              </div>
            </div>

            {/* Row 2: Post Nominals | Speciality */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Post Nominals</p>
                <p className="text-sm text-foreground mt-0.5">{postNominals || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Speciality / Profession</p>
                <p className="text-sm text-foreground mt-0.5">{speciality || "—"}</p>
              </div>
            </div>

            {/* Row 3: AHPRA Number */}
            <div>
              <p className="text-xs text-muted-foreground">AHPRA Number</p>
              <p className="text-sm text-foreground mt-0.5">{ahpraNumber || "—"}</p>
            </div>

            {/* Row 4: Phone Number */}
            <div>
              <p className="text-xs text-muted-foreground">Phone Number</p>
              <p className="text-sm text-foreground mt-0.5">{phone || "—"}</p>
            </div>

            {/* Signature — read-only */}
            <Separator />
            <div className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground">Signature</p>
              <div
                className="rounded-md border border-border bg-background flex items-center justify-center"
                style={{ height: "80px" }}
              >
                {signatureUrl ? (
                  <img
                    src={signatureUrl}
                    alt="Saved signature"
                    style={{ maxHeight: "70px", maxWidth: "100%", objectFit: "contain" }}
                  />
                ) : (
                  <span className="text-xs text-muted-foreground italic">No signature saved yet</span>
                )}
              </div>
            </div>
          </>
        )}

        {/* ── EDIT MODE ─────────────────────────────────────────────────────── */}
        {editingInfo && (
          <>
            {/* Row 1: Salutation | First Name | Last Name */}
            <div className="flex gap-3 items-end">
              <div className="flex flex-col gap-1.5 flex-shrink-0" style={{ width: "110px" }}>
                <Label className="text-xs">Salutation</Label>
                <Select value={salutation} onValueChange={setSalutation}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    {SALUTATIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 flex flex-col gap-1.5">
                <Label htmlFor="infoFirstName" className="text-xs">First Name</Label>
                <Input id="infoFirstName" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" />
              </div>
              <div className="flex-1 flex flex-col gap-1.5">
                <Label htmlFor="infoLastName" className="text-xs">Last Name</Label>
                <Input id="infoLastName" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name" />
              </div>
            </div>

            {/* Row 2: Post Nominals | Speciality */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="infoPostNominals" className="text-xs">Post Nominals</Label>
                <Input id="infoPostNominals" value={postNominals} onChange={e => setPostNominals(e.target.value)} placeholder="e.g. BDS FRACDS" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="infoSpeciality" className="text-xs">Speciality / Profession</Label>
                <Input id="infoSpeciality" value={speciality} onChange={e => setSpeciality(e.target.value)} placeholder="e.g. Dentist" />
              </div>
            </div>

            {/* Row 3: AHPRA Number */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="infoAhpra" className="text-xs">AHPRA Number</Label>
              <Input id="infoAhpra" value={ahpraNumber} onChange={e => setAhpraNumber(e.target.value)} placeholder="AHPRA registration number" />
            </div>

            {/* Row 4: Phone Number */}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="infoPhone" className="text-xs">Phone Number</Label>
              <Input id="infoPhone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone number" />
            </div>

            {/* Signature — editable */}
            <Separator />
            <div className="flex flex-col gap-2">
              <Label className="text-xs">Signature</Label>
              <div
                className="rounded-md border border-border bg-background flex items-center justify-center"
                style={{ height: "80px" }}
              >
                {signatureUrl ? (
                  <img
                    src={signatureUrl}
                    alt="Saved signature"
                    style={{ maxHeight: "70px", maxWidth: "100%", objectFit: "contain" }}
                  />
                ) : (
                  <span className="text-xs text-muted-foreground italic">No signature saved yet</span>
                )}
              </div>
              {!showSignaturePad ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full text-xs"
                  onClick={() => { setShowSignaturePad(true); setSignatureDataUrl("") }}
                >
                  Update Signature
                </Button>
              ) : (
                <>
                  <SignaturePad value={signatureDataUrl} onChange={setSignatureDataUrl} />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs"
                      onClick={() => { setShowSignaturePad(false); setSignatureDataUrl(signatureUrl) }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1 text-xs bg-teal-600 hover:bg-teal-700 text-white"
                      onClick={handleSaveSignature}
                      disabled={isSavingSignature || !signatureDataUrl}
                    >
                      {isSavingSignature ? "Saving…" : "Save Signature"}
                    </Button>
                  </div>
                  {sigSaveStatus === "success" && <span className="text-xs text-green-600">Signature saved.</span>}
                  {sigSaveStatus === "error" && <span className="text-xs text-red-500">Could not save signature.</span>}
                </>
              )}
            </div>
          </>
        )}
      </div>

    </div>
  )
}

// ── User Settings Tab ─────────────────────────────────────────────────────────
function UserSettingsTab() {
  const router = useRouter()

  // ── Email (read-only display; changed via Email Change section) ─────────────
  const [currentEmail, setCurrentEmail] = useState("")

  // ── Statuses ────────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(true)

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

  // ── Delete account ──────────────────────────────────────────────────────────
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteEmailInput, setDeleteEmailInput] = useState("")
  const [deletePassword, setDeletePassword]     = useState("")
  const [deleteStatus, setDeleteStatus]         = useState<"idle" | "deleting" | "error">("idle")
  const [deleteError, setDeleteError]           = useState("")

  // ── Load profile ────────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false
    async function loadProfile() {
      try {
        // Wait for Firebase to restore auth state (handles page refresh correctly)
        await firebaseAuth.authStateReady()
        const firebaseUser = firebaseAuth.currentUser
        if (!firebaseUser || cancelled) { setLoading(false); return }

        const token = await firebaseUser.getIdToken()
        const res = await fetch(`${API_URL}/api/firebase-auth/me`, {
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        if (data.success && !cancelled) {
          const u = data.user
          // Sync mismatch: if Firebase Auth email differs from local table, fix local
          const firebaseEmail = firebaseUser.email || ""
          const localEmail = u.email || ""
          if (firebaseEmail && firebaseEmail !== localEmail) {
            const syncRes = await fetch(`${API_URL}/api/firebase-auth/update-profile`, {
              method: "PUT",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
              body: JSON.stringify({ email: firebaseEmail }),
            })
            if (!cancelled && syncRes.ok) setCurrentEmail(firebaseEmail)
          } else {
            if (!cancelled) setCurrentEmail(localEmail || firebaseEmail)
          }
        }
      } catch { /* ignore */ } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadProfile()
    return () => { cancelled = true }
  }, [])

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

  // ── Delete account ──────────────────────────────────────────────────────────
  async function handleDeleteAccount() {
    const firebaseUser = firebaseAuth.currentUser
    if (!firebaseUser || !firebaseUser.email) {
      setDeleteStatus("error"); setDeleteError("No authenticated user found."); return
    }
    if (deleteEmailInput !== currentEmail) {
      setDeleteStatus("error"); setDeleteError("Email does not match."); return
    }
    if (!deletePassword) {
      setDeleteStatus("error"); setDeleteError("Please enter your password."); return
    }
    setDeleteStatus("deleting"); setDeleteError("")
    try {
      // Re-authenticate first
      const credential = EmailAuthProvider.credential(firebaseUser.email, deletePassword)
      await reauthenticateWithCredential(firebaseUser, credential)

      // Delete backend data
      const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/delete-account`, { method: "DELETE" })
      const result = await res.json()
      if (!result.success) {
        setDeleteStatus("error"); setDeleteError(result.error || "Failed to delete account."); return
      }

      // Delete Firebase Auth user, then sign out and redirect
      await deleteUser(firebaseUser)
      await signOut(firebaseAuth)
      router.push("/firebase-login?deleted=1")
    } catch (err) {
      const authErr = err as AuthError
      setDeleteStatus("error")
      setDeleteError(firebaseAuthError(authErr.code) || "An error occurred. Please try again.")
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
    <div className="flex flex-col gap-2">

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

      {/* ── Danger Zone ───────────────────────────────────────────────────── */}
      <div className="rounded-lg border border-red-200 bg-red-50/50 p-6 flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-semibold text-red-600">Danger Zone</h3>
          <p className="text-xs text-red-500/80 mt-0.5">
            Irreversible actions that permanently affect your account.
          </p>
        </div>
        <Separator className="bg-red-200" />
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-foreground">Delete My Account</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Permanently delete your account, profile and all practice locations.
            </p>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              setDeleteEmailInput("")
              setDeletePassword("")
              setDeleteStatus("idle")
              setDeleteError("")
              setDeleteDialogOpen(true)
            }}
          >
            Delete My Account
          </Button>
        </div>
      </div>

      {/* ── Delete Account Dialog ─────────────────────────────────────────── */}
      <Dialog open={deleteDialogOpen} onOpenChange={v => { if (!v) setDeleteDialogOpen(false) }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base text-red-600">Delete Account</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4 py-2">
            <p className="text-sm text-muted-foreground">
              This action is permanent and cannot be undone. All your data including your
              profile, practice locations and presets will be permanently deleted.
            </p>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deleteEmailConfirm" className="text-xs">
                Type your email address to confirm
              </Label>
              <Input
                id="deleteEmailConfirm"
                type="email"
                value={deleteEmailInput}
                onChange={e => setDeleteEmailInput(e.target.value)}
                placeholder={currentEmail || "your@email.com"}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="deletePassword" className="text-xs">
                Enter your password to confirm account deletion
              </Label>
              <PasswordInput
                id="deletePassword"
                value={deletePassword}
                onChange={setDeletePassword}
                placeholder="Your current password"
              />
            </div>

            {deleteStatus === "error" && (
              <p className="text-xs text-red-500">{deleteError}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleteStatus === "deleting"}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={
                deleteStatus === "deleting" ||
                deleteEmailInput !== currentEmail ||
                !deletePassword
              }
              onClick={handleDeleteAccount}
            >
              {deleteStatus === "deleting" ? "Deleting…" : "Permanently Delete My Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}

// ── Information Presets Tab ───────────────────────────────────────────────────
function PresetsTab() {
  const [presets, setPresets]               = useState<LocationPreset[]>([])
  const [loading, setLoading]               = useState(true)
  const [modalOpen, setModalOpen]           = useState(false)
  const [editingPreset, setEditingPreset]   = useState<LocationPreset | null>(null)
  const [deleteTarget, setDeleteTarget]     = useState<LocationPreset | null>(null)
  const [searchableConfirm, setSearchableConfirm] = useState<LocationPreset | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try { setPresets(await fetchPresets()) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  async function handleSetDefault(p: LocationPreset) {
    await fetchWithAuth(`${API_URL}/api/firebase-auth/locations/${p.practice_id}/set-default`, { method: "PUT" })
    load()
  }

  async function handleDelete(p: LocationPreset) {
    await fetchWithAuth(`${API_URL}/api/firebase-auth/locations/${p.practice_id}`, { method: "DELETE" })
    setDeleteTarget(null)
    load()
  }

  async function handleToggleSearchable(p: LocationPreset) {
    if (!p.is_searchable) {
      // Turning ON → show confirmation first
      setSearchableConfirm(p)
      return
    }
    // Turning OFF → toggle immediately
    await fetchWithAuth(
      `${API_URL}/api/firebase-auth/locations/${p.practice_id}/toggle-searchable`,
      { method: "PUT" }
    )
    load()
  }

  async function confirmSearchable() {
    if (!searchableConfirm) return
    await fetchWithAuth(
      `${API_URL}/api/firebase-auth/locations/${searchableConfirm.practice_id}/toggle-searchable`,
      { method: "PUT" }
    )
    setSearchableConfirm(null)
    load()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Section heading */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-foreground">Your Practice Locations</h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage your clinic locations and details. These appear as sender presets.
          </p>
        </div>
        <Button size="sm" className="flex-shrink-0" onClick={() => { setEditingPreset(null); setModalOpen(true) }}>
          + Add Location
        </Button>
      </div>

      {/* Empty state */}
      {presets.length === 0 && (
        <div className="rounded-lg border border-dashed border-border p-10 text-center">
          <p className="text-sm text-muted-foreground">No practice locations saved yet.</p>
        </div>
      )}

      {/* Presets list */}
      {presets.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {presets.map(p => {
            const address1 = p.address_line1 || [p.unit_level, p.street_no, p.street_name, p.street_type].filter(Boolean).join(" ")
            const address2 = p.address_line2 || ""
            const suburbLine = [p.suburb, p.state, p.post_code].filter(Boolean).join(" ")
            const phone = p.phone_no || p.practitioner_phone_no
            const email = p.practice_email || p.practitioner_email

            return (
              <div
                key={p.practice_id}
                className={`rounded-lg border bg-white p-5 flex flex-col gap-3 ${
                  p.is_default ? "border-teal-200 bg-teal-50/40" : "border-border"
                }`}
              >
                {/* Card header: name + action buttons */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <span className="text-base font-bold text-foreground leading-tight">
                      {p.practice_name || `Location ${p.practice_id}`}
                    </span>
                    {p.is_default && (
                      <span className="inline-flex items-center text-xs font-medium text-teal-700 bg-teal-100 rounded-full px-2 py-0.5 w-fit">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!p.is_default && (
                      <Button
                        size="sm" variant="ghost"
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => handleSetDefault(p)}
                      >
                        Set Default
                      </Button>
                    )}
                    <Button
                      size="sm" variant="ghost" className="h-7 w-7 p-0"
                      onClick={() => { setEditingPreset(p); setModalOpen(true) }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm" variant="ghost"
                      className="h-7 w-7 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                      onClick={() => setDeleteTarget(p)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Address lines */}
                {(address1 || address2 || suburbLine) && (
                  <div className="flex flex-col gap-0.5 text-sm text-muted-foreground">
                    {address1 && <span>{address1}</span>}
                    {address2 && <span>{address2}</span>}
                    {suburbLine && <span>{suburbLine}</span>}
                  </div>
                )}

                {/* Phone | Email */}
                {(phone || email) && (
                  <p className="text-sm text-muted-foreground">
                    {[phone, email].filter(Boolean).join(" | ")}
                  </p>
                )}

                {/* Website */}
                {p.website && (
                  <p className="text-sm text-muted-foreground">{p.website}</p>
                )}

                {/* Searchable toggle */}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Receive referrals at this location</span>
                    <Info className="h-3 w-3 text-muted-foreground/50 flex-shrink-0" />
                  </div>
                  <Switch
                    checked={p.is_searchable}
                    onCheckedChange={() => handleToggleSearchable(p)}
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <PresetModal
        open={modalOpen}
        preset={editingPreset}
        onClose={() => setModalOpen(false)}
        onSuccess={() => { setModalOpen(false); load() }}
      />

      {/* Delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={v => { if (!v) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this location?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{deleteTarget ? presetLabel(deleteTarget) : ""}&rdquo; will be removed from your locations.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 hover:bg-red-600"
              onClick={() => deleteTarget && handleDelete(deleteTarget)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Searchable confirm */}
      <AlertDialog open={!!searchableConfirm} onOpenChange={v => { if (!v) setSearchableConfirm(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Make this location searchable?</AlertDialogTitle>
            <AlertDialogDescription>
              This will make your practice details visible to all ReferralWriter users in recipient search.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmSearchable}>Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

// ── Public Page Tab ───────────────────────────────────────────────────────────
type LocFieldKey = "clinicName" | "address" | "suburbState" | "phone" | "email" | "website" | "providerNumber"
type LocToggle = { master: boolean; fields: Record<LocFieldKey, boolean> }

const DEFAULT_LOC_FIELDS: Record<LocFieldKey, boolean> = {
  clinicName: true, address: true, suburbState: true,
  phone: true, email: true, website: true, providerNumber: true,
}

function PublicPageTab() {
  const [enabled, setEnabled] = useState(false)
  const [firstName, setFirstName]       = useState("")
  const [lastName, setLastName]         = useState("")
  const [accountNo, setAccountNo]       = useState("")
  const [salutation, setSalutation]     = useState("")
  const [postNominals, setPostNominals] = useState("")
  const [speciality, setSpeciality]     = useState("")
  const [ahpraNumber, setAhpraNumber]   = useState("")
  const [providerNumber, setProviderNumber] = useState("")
  const [bio, setBio]                   = useState("")

  const [showPostNominals, setShowPostNominals] = useState(true)
  const [showSpeciality, setShowSpeciality]     = useState(true)
  const [showAhpra, setShowAhpra]               = useState(false)

  const [profilePhoto, setProfilePhoto]     = useState("")
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const photoInputRef = useRef<HTMLInputElement>(null)

  const [locations, setLocations]     = useState<LocationPreset[]>([])
  const [locToggles, setLocToggles]   = useState<Record<number, LocToggle>>({})

  function setLocMaster(id: number, v: boolean) {
    setLocToggles(prev => ({ ...prev, [id]: { ...prev[id], master: v } }))
  }
  function setLocField(id: number, field: LocFieldKey, v: boolean) {
    setLocToggles(prev => ({
      ...prev,
      [id]: { ...prev[id], fields: { ...prev[id].fields, [field]: v } },
    }))
  }

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        await firebaseAuth.authStateReady()
        const firebaseUser = firebaseAuth.currentUser
        if (!firebaseUser || cancelled) return
        const token = await firebaseUser.getIdToken()
        const [profileRes, presets] = await Promise.all([
          fetch(`${API_URL}/api/firebase-auth/me`, {
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          }),
          fetchPresets(),
        ])
        const data = await profileRes.json()
        if (data.success && !cancelled) {
          const u = data.user
          setFirstName(u.first_name       || "")
          setLastName(u.last_name         || "")
          setAccountNo(u.account_no       || "")
          setSalutation(u.salutation      || "")
          setPostNominals(u.post_nominals || "")
          setSpeciality(u.speciality      || "")
          setAhpraNumber(u.ahpra_number   || "")
          setProviderNumber(u.provider_number || "")
          setProfilePhoto(u.profile_photo || "")
        }
        if (!cancelled) {
          setLocations(presets)
          const init: Record<number, LocToggle> = {}
          presets.forEach(p => {
            init[p.practice_id] = { master: true, fields: { ...DEFAULT_LOC_FIELDS } }
          })
          setLocToggles(init)
        }
      } catch { /* ignore */ }
    }
    load()
    return () => { cancelled = true }
  }, [])

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ""
    setUploadingPhoto(true)
    try {
      const url = await uploadProfilePhoto(file)
      await fetchWithAuth(`${API_URL}/api/firebase-auth/profile-photo`, {
        method: "POST",
        body: JSON.stringify({ profile_photo: url }),
      })
      setProfilePhoto(url)
      toast.success("Profile photo updated.")
    } catch {
      toast.error("Failed to upload photo. Please try again.")
    } finally {
      setUploadingPhoto(false)
    }
  }

  const slug = [firstName, lastName].filter(Boolean).join("").toLowerCase().replace(/\s+/g, "")
  const publicUrl = `www.referralwriterai.com.au/dr${slug}${accountNo.toLowerCase()}`
  const initials  = [firstName[0], lastName[0]].filter(Boolean).join("").toUpperCase() || "?"

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-base font-semibold text-foreground">Public Profile Page</h3>
        <p className="text-sm text-muted-foreground mt-0.5">
          Create a public page to share your professional information with patients and colleagues.
        </p>
      </div>

      {/* Enable toggle */}
      <div className="rounded-lg border border-border bg-card p-4 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-foreground">Enable Public Page</p>
          <p className="text-xs text-muted-foreground mt-0.5">Make your professional profile publicly accessible</p>
        </div>
        <Switch checked={enabled} onCheckedChange={setEnabled} />
      </div>

      {enabled && (
        <>
          {/* Public URL */}
          <div className="rounded-lg border border-border bg-card p-4 flex flex-col gap-2">
            <Label className="text-xs font-medium">Your Public Page URL</Label>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-9 flex items-center px-3 rounded-md border border-border bg-muted text-sm text-muted-foreground select-all truncate">
                {publicUrl}
              </div>
              <button
                type="button"
                className="h-9 w-9 flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted transition-colors flex-shrink-0"
                title="Open public page"
                onClick={() => window.open(`https://${publicUrl}`, "_blank")}
              >
                <ExternalLink className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
          </div>

          {/* Profile Picture */}
          <div className="rounded-lg border border-border bg-card p-4 flex flex-col gap-3">
            <Label className="text-xs font-medium">Profile Picture</Label>
            <div className="flex items-center gap-4">
              <div
                className="relative flex-shrink-0 cursor-pointer"
                onClick={() => photoInputRef.current?.click()}
              >
                <div className="h-16 w-16 rounded-full bg-primary flex items-center justify-center overflow-hidden">
                  {profilePhoto
                    ? <img src={profilePhoto} alt="Profile" className="h-full w-full object-cover" />
                    : <span className="text-xl font-bold text-primary-foreground">{initials}</span>
                  }
                </div>
                <button
                  type="button"
                  className="absolute bottom-0 right-0 h-6 w-6 rounded-full bg-card border border-border flex items-center justify-center hover:bg-muted transition-colors"
                  title="Upload photo"
                  onClick={e => { e.stopPropagation(); photoInputRef.current?.click() }}
                >
                  {uploadingPhoto
                    ? <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                    : <Camera className="h-3 w-3 text-muted-foreground" />
                  }
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Upload a professional photo to display on your public page.
              </p>
            </div>
          </div>

          {/* About You */}
          <div className="rounded-lg border border-border bg-card p-4 flex flex-col gap-2">
            <Label className="text-xs font-medium">About You</Label>
            <p className="text-xs text-muted-foreground">Add a short bio to introduce yourself to visitors</p>
            <textarea
              value={bio}
              onChange={e => setBio(e.target.value)}
              rows={4}
              placeholder="Write a brief introduction about yourself, your experience, and areas of expertise..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring resize-none"
            />
          </div>

          {/* Profile Information */}
          <div className="rounded-lg border border-border bg-card p-4 flex flex-col gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">Profile Information</p>
              <p className="text-xs text-muted-foreground mt-0.5">Choose what information is visible on your public page</p>
            </div>
            <Separator />

            {/* Always-visible rows */}
            {[
              { label: "Salutation", value: salutation },
              { label: "First Name", value: firstName },
              { label: "Last Name",  value: lastName  },
            ].map(({ label, value }) => (
              <div key={label} className="flex items-center gap-3 py-1">
                <span className="w-32 flex-shrink-0 text-xs text-muted-foreground">{label}</span>
                <span className={`flex-1 text-sm ${value ? "text-foreground" : "text-muted-foreground italic"}`}>
                  {value || "Not set"}
                </span>
              </div>
            ))}

            <Separator />

            {/* Toggleable rows */}
            {[
              { label: "Post-Nominals", value: postNominals, checked: showPostNominals, onToggle: setShowPostNominals },
              { label: "Speciality",    value: speciality,   checked: showSpeciality,   onToggle: setShowSpeciality   },
              { label: "AHPRA Number",  value: ahpraNumber,  checked: showAhpra,        onToggle: setShowAhpra        },
            ].map(({ label, value, checked, onToggle }) => (
              <div key={label} className="flex items-center gap-3 py-1">
                <span className="w-32 flex-shrink-0 text-xs text-muted-foreground">{label}</span>
                <span className={`flex-1 text-sm ${value ? "text-foreground" : "text-muted-foreground italic"}`}>
                  {value || "Not set"}
                </span>
                <Switch checked={checked} onCheckedChange={onToggle} />
              </div>
            ))}
          </div>

          {/* Practice Locations */}
          <div className="rounded-lg border border-border bg-card p-4 flex flex-col gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">Practice Locations</p>
              <p className="text-xs text-muted-foreground mt-0.5">Choose which locations and details are visible on your public page</p>
            </div>
            <Separator />

            {locations.length === 0 ? (
              <p className="text-sm text-muted-foreground italic">No practice locations added yet</p>
            ) : (
              <div className="flex flex-col gap-3">
                {locations.map(p => {
                  const toggle = locToggles[p.practice_id]
                  if (!toggle) return null
                  const phone       = p.phone_no || p.practitioner_phone_no || ""
                  const email       = p.practice_email || p.practitioner_email || ""
                  const address1    = p.address_line1 || [p.unit_level, p.street_no, p.street_name, p.street_type].filter(Boolean).join(" ") || ""
                  const suburbState = [p.suburb, p.state].filter(Boolean).join(" ")
                  const subFields: { key: LocFieldKey; label: string; value: string }[] = [
                    { key: "clinicName",      label: "Clinic Name",      value: p.practice_name || "" },
                    { key: "address",         label: "Address",          value: address1 },
                    { key: "suburbState",     label: "Suburb / State",   value: suburbState },
                    { key: "phone",           label: "Phone",            value: phone },
                    { key: "email",           label: "Email",            value: email },
                    { key: "website",         label: "Website",          value: p.website || "" },
                    { key: "providerNumber",  label: "Provider Number",  value: providerNumber },
                  ]
                  return (
                    <div key={p.practice_id} className="rounded-lg border border-border bg-background p-3 flex flex-col gap-2">
                      {/* Master toggle row */}
                      <div className="flex items-center gap-3">
                        <span className="flex-1 text-sm font-semibold text-foreground">
                          {p.practice_name || `Location ${p.practice_id}`}
                        </span>
                        <Switch checked={toggle.master} onCheckedChange={v => setLocMaster(p.practice_id, v)} />
                      </div>

                      {/* Sub-field rows */}
                      {toggle.master && (
                        <>
                          <Separator />
                          {subFields.map(({ key, label, value }) => (
                            <div key={key} className="flex items-center gap-3 py-0.5">
                              <span className="w-32 flex-shrink-0 text-xs text-muted-foreground">{label}</span>
                              <span className={`flex-1 text-sm ${value ? "text-foreground" : "text-muted-foreground italic"}`}>
                                {value || "Not set"}
                              </span>
                              <Switch
                                checked={toggle.fields[key]}
                                onCheckedChange={v => setLocField(p.practice_id, key, v)}
                              />
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ── Subscription Tab ──────────────────────────────────────────────────────────
function SubscriptionTab() {
  const freePlanFeatures = [
    "5 referral letters per month",
    "Basic templates",
    "Email support",
    "1 practice location",
  ]
  const premiumFeatures = [
    "Unlimited referral letters",
    "All premium templates",
    "Priority support",
    "Unlimited practice locations",
    "AI-powered polish feature",
    "Custom letterhead designs",
  ]

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-base font-semibold text-foreground">Subscription &amp; Payments</h3>
        <p className="text-sm text-muted-foreground mt-0.5">Manage your subscription plan and billing.</p>
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-2 gap-4">
        {/* Free */}
        <div className="rounded-lg border border-border bg-card p-5 flex flex-col gap-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Free</p>
            <p className="text-2xl font-bold text-foreground mt-1">$0<span className="text-sm font-normal text-muted-foreground">/month</span></p>
          </div>
          <ul className="flex flex-col gap-2 flex-1">
            {freePlanFeatures.map(f => (
              <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="mt-0.5 h-4 w-4 rounded-full bg-muted flex items-center justify-center flex-shrink-0 text-[10px] text-muted-foreground">✓</span>
                {f}
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" disabled className="w-full text-muted-foreground">
            Current Plan
          </Button>
        </div>

        {/* Premium */}
        <div className="rounded-lg border-2 border-teal-400 bg-card p-5 flex flex-col gap-4 relative">
          <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-teal-500 text-white text-xs font-semibold px-3 py-0.5 rounded-full">
            Recommended
          </span>
          <div>
            <p className="text-sm font-semibold text-foreground">Premium Unlimited</p>
            <p className="text-2xl font-bold text-foreground mt-1">$29<span className="text-sm font-normal text-muted-foreground">/month</span></p>
          </div>
          <ul className="flex flex-col gap-2 flex-1">
            {premiumFeatures.map(f => (
              <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                <span className="mt-0.5 h-4 w-4 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0 text-[10px] text-teal-700">✓</span>
                {f}
              </li>
            ))}
          </ul>
          <Button size="sm" className="w-full bg-teal-500 hover:bg-teal-600 text-white">
            Upgrade to Premium
          </Button>
        </div>
      </div>

      {/* Billing history */}
      <div className="rounded-lg border border-border bg-card p-5 flex flex-col gap-3">
        <h4 className="text-sm font-semibold text-foreground">Billing History</h4>
        <Separator />
        <p className="text-sm text-muted-foreground">No billing history available.</p>
      </div>
    </div>
  )
}

// ── Page shell ────────────────────────────────────────────────────────────────
function SettingsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const tab = searchParams.get("tab")
  const activeTab = tab === "subscription" ? "subscription"
    : (tab === "presets" || tab === "information-presets" || tab === "locations") ? "presets"
    : tab === "profile" ? "profile"
    : "user-settings"

  const [headerUser, setHeaderUser] = useState<{
    salutation: string; firstName: string; lastName: string; accountNo: string; speciality: string
  } | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        await firebaseAuth.authStateReady()
        const firebaseUser = firebaseAuth.currentUser
        if (!firebaseUser || cancelled) return
        const token = await firebaseUser.getIdToken()
        const res = await fetch(`${API_URL}/api/firebase-auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const data = await res.json()
        if (data.success && !cancelled) {
          const u = data.user
          setHeaderUser({
            salutation: u.salutation   || "",
            firstName:  u.first_name   || "",
            lastName:   u.last_name    || "",
            accountNo:  u.account_no   || "",
            speciality: u.speciality   || "",
          })
        }
      } catch { /* ignore */ }
    }
    load()
    return () => { cancelled = true }
  }, [])

  return (
    <div className="min-h-screen bg-background">
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-card">
        <div className="max-w-2xl mx-auto px-6 py-3 flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => router.push("/")} className="h-7 px-2">
            <ArrowLeft className="mr-1 h-3.5 w-3.5" />
            <span className="text-xs">Back</span>
          </Button>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="flex items-center gap-3 cursor-pointer hover:opacity-75 transition-opacity"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary flex-shrink-0">
              <span className="text-sm font-bold text-primary-foreground">R</span>
            </div>
            <div className="text-left">
              <h1 className="text-sm font-semibold text-foreground">ReferralWriter BI</h1>
              <p className="text-xs text-muted-foreground">Settings</p>
            </div>
          </button>
          {headerUser && (
            <div className="ml-auto text-right">
              <p className="text-xs font-medium text-foreground">
                {[headerUser.salutation, headerUser.firstName, headerUser.lastName].filter(Boolean).join(" ")}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {[headerUser.accountNo, headerUser.speciality].filter(Boolean).join(" · ")}
              </p>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-6 pt-[72px] pb-8">
        <h2 className="text-xl font-semibold text-foreground mb-6">Settings</h2>

        <Tabs defaultValue={activeTab}>
          <TabsList className="mb-6 w-full">
            <TabsTrigger value="profile" className="flex-1 flex items-center justify-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="user-settings" className="flex-1 flex items-center justify-center gap-1.5">
              <User className="h-3.5 w-3.5" />
              Account
            </TabsTrigger>
            <TabsTrigger value="presets" className="flex-1 flex items-center justify-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              Practice Locations
            </TabsTrigger>
            <TabsTrigger value="public-page" className="flex-1 flex items-center justify-center gap-1.5">
              Public Page
            </TabsTrigger>
            <TabsTrigger value="subscription" className="flex-1 flex items-center justify-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5" />
              Subscription
            </TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <ProfileTab />
          </TabsContent>

          <TabsContent value="user-settings">
            <UserSettingsTab />
          </TabsContent>

          <TabsContent value="presets">
            <PresetsTab />
          </TabsContent>

          <TabsContent value="public-page">
            <PublicPageTab />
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
