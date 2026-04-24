"use client"

import { useRouter } from "next/navigation"
import { RecipientSearchDialog } from "@/components/recipient-search-dialog"
import { useLetterData } from "@/lib/letter-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Mic,
  Search,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Loader2,
  Info,
} from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

import { GlobalDictationPopup, type ParsedFields } from "@/components/global-dictation-popup"
import { SenderSearchDialog, type SenderSearchInitial } from "@/components/sender-search-dialog"
import { API_URL } from "@/lib/config"
import { firebaseAuth } from "@/lib/firebase"

import { useRef, useState, useEffect } from "react"
import { SpeechRecognition, SpeechRecognitionEvent } from "types/speech-recognition" // Assuming SpeechRecognition and SpeechRecognitionEvent are declared in a types file

import { PresetModal } from "@/components/preset-modal"
import { type LocationPreset, presetLabel } from "@/lib/presets"
import { COLOR_SCHEMES, type ColorSchemeKey } from "@/lib/color-schemes"

const SAVED_RECIPIENTS = [
  {
    id: "peter-smith",
    label: "Dr Peter Smith (Cardiologist) - Eastern Neurology Group, Hawthorn, VIC",
    salutation: "Dr",
    firstName: "Peter",
    lastName: "Smith",
    clinicName: "Eastern Neurology Group",
    clinicAddressLine1: "17 Eagles Rd, Hawthorn, VIC, 3245",
    clinicAddressLine2: "",
    phone: "(08) 9888 5454",
    email: "paulsands@gmail.com",
  },
  {
    id: "peter-solder",
    label: "Dr Peter Solder (Cardiologist) - Heart Health, Essendon, VIC",
    salutation: "Dr",
    firstName: "Peter",
    lastName: "Solder",
    clinicName: "Heart Health",
    clinicAddressLine1: "Tenyson Medical Centre",
    clinicAddressLine2: "876 Main North Rd, Essendon, VIC 3012",
    phone: "(08) 9866 9934",
    email: "admin@hearthealth.com.au",
  },
  {
    id: "paul-sands",
    label: "Dr Paul Sands (Neurologist) - St Andrews Hospital, Glen Waverley, VIC",
    salutation: "Dr",
    firstName: "Paul",
    lastName: "Sands",
    clinicName: "Neurology Department",
    clinicAddressLine1: "St Andrews Hospital",
    clinicAddressLine2: "40 Easter Rd, Glen Waverley, VIC 3150",
    phone: "(08) 8735 2231",
    email: "paul.sands@standrews.com.au",
  },
]

type CCSlot = "cc1" | "cc2" | "cc3" | "cc4"
const CC_SLOTS: CCSlot[] = ["cc1", "cc2", "cc3", "cc4"]

export function ControlPanel() {
  const { data, updateField } = useLetterData()
  const router = useRouter()
  const [showDictationPopup, setShowDictationPopup] = useState(false)
  const [isDictatingBody, setIsDictatingBody] = useState(false)
  const [isDictatingPatient, setIsDictatingPatient] = useState(false)
  const [isEditingUserInfo, setIsEditingUserInfo] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [extraRecipients, setExtraRecipients] = useState<CCSlot[]>([])
  const [openCC, setOpenCC] = useState<Partial<Record<CCSlot, boolean>>>({})
  const [ccSearchSlot, setCCSearchSlot] = useState<CCSlot | null>(null)

  const [senderSearchOpen, setSenderSearchOpen] = useState(false)
  const [senderSearchInitial, setSenderSearchInitial] = useState<SenderSearchInitial>({})

  const [recipientSearchOpen, setRecipientSearchOpen] = useState(false)
  const [recipientSearchInitial, setRecipientSearchInitial] = useState<Record<string, string>>({})

  // ── Collapsible section states ──────────────────────────────────────────
  const [openSender, setOpenSender]                   = useState(false)
  const [openSenderPractice, setOpenSenderPractice]   = useState(false)
  const [openDate, setOpenDate]                       = useState(false)
  const [openRecipient, setOpenRecipient]             = useState(false)
  const [openPatient, setOpenPatient]                 = useState(false)
  const [openStyles, setOpenStyles]                   = useState(false)
  const [savedSignatureDataUrl, setSavedSignatureDataUrl] = useState<string>("")
  const [isPolishingBody, setIsPolishingBody] = useState(false)

  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const bodyRecognitionRef = useRef<SpeechRecognition | null>(null)
  const confirmedBodyRef = useRef<string>("")
  const bodyEditorRef = useRef<HTMLDivElement>(null)
  const bodyChangedFromEditorRef = useRef(false)
  const [activeFormats, setActiveFormats] = useState<Set<string>>(new Set())

  // ── Location presets ────────────────────────────────────────────────────────
  const [presets, setPresets]               = useState<LocationPreset[]>([])
  const [selectedPracticeId, setSelectedPracticeId] = useState<number | null>(null)
  const [presetModalOpen, setPresetModalOpen] = useState(false)

  // On mount: wait for Firebase auth, then load profile + presets in parallel
  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        await firebaseAuth.authStateReady()
        const firebaseUser = firebaseAuth.currentUser
        if (!firebaseUser || cancelled) return

        const token = await firebaseUser.getIdToken()
        const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` }

        // Fetch profile and presets in parallel
        const [profileRes, presetsRes] = await Promise.all([
          fetch(`${API_URL}/api/firebase-auth/me`, { headers }),
          fetch(`${API_URL}/api/firebase-auth/locations`, { headers }),
        ])
        const [profileJson, presetsJson] = await Promise.all([
          profileRes.json(),
          presetsRes.json(),
        ])

        if (cancelled) return

        // Populate sender personal fields
        if (profileJson.success) {
          const u = profileJson.user
          updateField("senderSalutation",     u.salutation       || "")
          updateField("senderFirstName",      u.first_name       || "")
          updateField("senderLastName",       u.last_name        || "")
          updateField("senderPostNominals",   u.post_nominals    || "")
          updateField("senderSpeciality",     u.speciality       || "")
          updateField("senderAhpraNumber",    u.ahpra_number     || "")
          updateField("senderProviderNumber", u.provider_number  || "")
          if (u.signature_image) {
            setSavedSignatureDataUrl(u.signature_image)
            // Proxy through backend to get a data URL — Firebase Storage URLs fail
            // canvas crossOrigin loading due to missing CORS headers on the bucket.
            try {
              const proxyRes = await fetch(`${API_URL}/api/firebase-auth/signature-proxy`, { headers })
              if (proxyRes.ok) {
                const blob = await proxyRes.blob()
                const dataUrl = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader()
                  reader.onloadend = () => resolve(reader.result as string)
                  reader.onerror = reject
                  reader.readAsDataURL(blob)
                })
                if (!cancelled) updateField("signatureImage", dataUrl)
              } else {
                updateField("signatureImage", u.signature_image)
              }
            } catch {
              updateField("signatureImage", u.signature_image)
            }
          }
        }

        // Populate presets and auto-select default location
        if (presetsJson.success) {
          const list: LocationPreset[] = presetsJson.presets || []
          setPresets(list)
          const def = list.find(p => p.is_default) || list[0] || null
          if (def && !cancelled) {
            setSelectedPracticeId(def.practice_id)
            applyPreset(def)
          }
        }
      } catch { /* silently ignore */ }
    }
    init()
    return () => { cancelled = true }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Sync data.body → contentEditable when changed externally (polish, dictation, clear)
  useEffect(() => {
    if (bodyChangedFromEditorRef.current) return
    if (bodyEditorRef.current && document.activeElement !== bodyEditorRef.current) {
      const newHTML = data.body || ""
      if (bodyEditorRef.current.innerHTML !== newHTML) {
        bodyEditorRef.current.innerHTML = newHTML
      }
    }
  }, [data.body])

  function applyPreset(p: LocationPreset) {
    updateField("senderClinicName",    p.practice_name        || "")
    updateField("senderAddressLine1",  p.address_line1 || [p.unit_level, p.street_no, p.street_name, p.street_type].filter(Boolean).join(" ") || "")
    updateField("senderAddressLine2",  p.address_line2 || [p.suburb, p.state, p.post_code].filter(Boolean).join(" ") || "")
    updateField("senderPhone",         p.phone_no || p.practitioner_phone_no || "")
    updateField("senderEmail",         p.practice_email || p.practitioner_email || "")
    updateField("senderWebsite",       p.website || "")
  }

  function handlePresetChange(practiceIdStr: string) {
    const id = parseInt(practiceIdStr)
    const preset = presets.find(p => p.practice_id === id)
    if (!preset) return
    setSelectedPracticeId(id)
    applyPreset(preset)
  }


  function handleClearPatient() {
    updateField("patientName", "")
    updateField("patientDOB", "")
    updateField("patientAddressLine1", "")
    updateField("patientAddressLine2", "")
    updateField("patientPhone", "")
  }

  function handleClearBody() {
    updateField("body", "")
    if (bodyEditorRef.current) bodyEditorRef.current.innerHTML = ""
  }

  function handleBodyInput() {
    if (!bodyEditorRef.current) return
    bodyChangedFromEditorRef.current = true
    updateField("body", bodyEditorRef.current.innerHTML)
    setTimeout(() => { bodyChangedFromEditorRef.current = false }, 0)
  }

  function updateActiveFormats() {
    const s = new Set<string>()
    try {
      if (document.queryCommandState("bold")) s.add("bold")
      if (document.queryCommandState("italic")) s.add("italic")
      if (document.queryCommandState("underline")) s.add("underline")
    } catch { /* ignore */ }
    setActiveFormats(s)
  }

  function toggleFormat(cmd: string) {
    bodyEditorRef.current?.focus()
    document.execCommand(cmd)
    updateActiveFormats()
  }

  async function handlePolishBody(textOverride?: string) {
    const text = (textOverride ?? data.body).trim()
    if (!text) return
    setIsPolishingBody(true)
    try {
      await firebaseAuth.authStateReady()
      const token = await firebaseAuth.currentUser?.getIdToken()
      const res = await fetch(`${API_URL}/api/ai/polish`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ body: text }),
      })
      const json = await res.json()
      if (json.success && json.polished) {
        updateField("body", json.polished)
      }
    } catch {
      // silently ignore polish errors
    } finally {
      setIsPolishingBody(false)
    }
  }

  function handleCCSelect(slot: CCSlot, result: any) {
    updateField(`${slot}Salutation` as any, result.salutation || "")
    updateField(`${slot}FirstName` as any, result.first_name || "")
    updateField(`${slot}LastName` as any, result.last_name || "")
    updateField(`${slot}Speciality` as any, result.speciality || "")
    updateField(`${slot}ClinicName` as any, result.practice_name || "")
    updateField(`${slot}ClinicAddressLine1` as any,
      [result.street_no, result.street_name, result.street_type].filter(Boolean).join(" "))
    updateField(`${slot}ClinicAddressLine2` as any,
      [result.suburb, result.post_code].filter(Boolean).join(" "))
    updateField(`${slot}Email` as any, result.practitioner_email || "")
  }

  function clearCCSlot(slot: CCSlot) {
    const fields = ["Salutation","FirstName","LastName","Speciality","ClinicName","ClinicAddressLine1","ClinicAddressLine2","Email"]
    fields.forEach(f => updateField(`${slot}${f}` as any, ""))
  }

  function addRecipient() {
    const next = CC_SLOTS.find(s => !extraRecipients.includes(s))
    if (!next) return
    setExtraRecipients(prev => [...prev, next])
    setOpenCC(prev => ({ ...prev, [next]: true }))
  }

  function handleRecipientSelect(result: any) {
    updateField("recipientSalutation", result.salutation || "")
    updateField("recipientFirstName", result.first_name || "")
    updateField("recipientLastName", result.last_name || "")
    updateField("recipientSpeciality", result.speciality || "")
    updateField("recipientClinicName", result.practice_name || "")
    updateField("recipientClinicAddressLine1",
      [result.street_no, result.street_name, result.street_type]
        .filter(Boolean).join(" "))
    updateField("recipientClinicAddressLine2",
      [result.suburb, result.post_code]
        .filter(Boolean).join(" "))
    updateField("recipientPhone", result.practitioner_phone_no || "")
    updateField("recipientEmail", result.practitioner_email || "")
  }


  function selectRecipient(recipientId: string) {
    const recipient = SAVED_RECIPIENTS.find((r) => r.id === recipientId)
    if (!recipient) return
    updateField("recipientSalutation", recipient.salutation)
    updateField("recipientFirstName", recipient.firstName)
    updateField("recipientLastName", recipient.lastName)
    updateField("recipientClinicName", recipient.clinicName)
    updateField("recipientClinicAddressLine1", recipient.clinicAddressLine1)
    updateField("recipientClinicAddressLine2", recipient.clinicAddressLine2)
    updateField("recipientPhone", recipient.phone)
    updateField("recipientEmail", recipient.email)
  }


  function startBodyDictation() {
    // ── Stop if already listening ──────────────────────────────────────────
    if (isDictatingBody) {
      console.log("[BodyDictation] Stopping dictation")
      bodyRecognitionRef.current?.stop()
      bodyRecognitionRef.current = null
      setIsDictatingBody(false)
      return
    }

    const SpeechRecognitionClass =
      (window as unknown as { SpeechRecognition?: typeof SpeechRecognition }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition

    if (!SpeechRecognitionClass) {
      console.error("[BodyDictation] SpeechRecognition API not available in this browser")
      alert("Speech recognition is not supported in this browser. Try Chrome or Edge.")
      return
    }

    bodyEditorRef.current?.blur()
    const plainBase = bodyEditorRef.current?.innerText?.trimEnd() ?? ""
    console.log("[BodyDictation] Starting — confirmedBodyRef set to plain text length:", plainBase.length)
    confirmedBodyRef.current = plainBase

    const recognition = new SpeechRecognitionClass()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = "en-AU"

    recognition.onstart = () => {
      console.log("[BodyDictation] onstart — microphone active")
      setIsDictatingBody(true)
    }

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalTranscript = ""
      let interimTranscript = ""

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript
        if (event.results[i].isFinal) {
          finalTranscript += t
        } else {
          interimTranscript += t
        }
      }

      if (finalTranscript) {
        const sep = confirmedBodyRef.current ? " " : ""
        confirmedBodyRef.current = confirmedBodyRef.current + sep + finalTranscript
        console.log("[BodyDictation] final chunk:", JSON.stringify(finalTranscript))
      }

      // Always write confirmed + interim to the body field so preview updates live
      const sep = confirmedBodyRef.current && interimTranscript ? " " : ""
      updateField("body", confirmedBodyRef.current + sep + interimTranscript)
    }

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error("[BodyDictation] onerror:", event.error, event.message)
      setIsDictatingBody(false)
      bodyRecognitionRef.current = null
    }

    recognition.onend = () => {
      console.log("[BodyDictation] onend fired — isDictatingBody will be reset")
      setIsDictatingBody(false)
      bodyRecognitionRef.current = null
      // Auto-polish after dictation completes
      const finalText = confirmedBodyRef.current.trim()
      if (finalText) {
        handlePolishBody(finalText)
      }
    }

    try {
      recognition.start()
      bodyRecognitionRef.current = recognition
      console.log("[BodyDictation] recognition.start() called")
    } catch (err) {
      console.error("[BodyDictation] recognition.start() threw:", err)
      setIsDictatingBody(false)
    }
  }

  function startPatientDictation() {
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
      alert("Speech recognition is not supported in this browser.")
      return
    }

    const SpeechRecognitionClass =
      (window as unknown as { SpeechRecognition?: typeof SpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition

    if (!SpeechRecognitionClass) return

    if (isDictatingPatient) {
      recognitionRef.current?.stop()
      setIsDictatingPatient(false)
      return
    }

    const recognition = new SpeechRecognitionClass()
    recognition.continuous = true
    recognition.interimResults = false
    recognition.lang = "en-AU"

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          transcript += event.results[i][0].transcript
        }
      }
      parsePatientDictation(transcript)
    }

    recognition.onerror = () => {
      setIsDictatingPatient(false)
    }

    recognition.onend = () => {
      setIsDictatingPatient(false)
    }

    recognitionRef.current = recognition
    recognition.start()
    setIsDictatingPatient(true)
  }

  function parsePatientDictation(text: string) {
    const lower = text.toLowerCase()

    const nameMatch = lower.match(/(?:name\s+(?:is\s+)?)?(.+?)(?:\s+born|\s+date of birth|\s+dob|\s+address|\s+phone|$)/i)
    if (nameMatch && !lower.includes("born") && !lower.includes("address") && !lower.includes("phone")) {
      updateField("patientName", text.trim())
      return
    }

    const dobMatch = lower.match(/(?:born|dob|date of birth)\s+(?:is\s+)?(.+?)(?:\s+address|\s+phone|$)/i)
    if (dobMatch) {
      updateField("patientDOB", dobMatch[1].trim())
    }

    const addressMatch = lower.match(/address\s+(?:is\s+)?(.+?)(?:\s+phone|$)/i)
    if (addressMatch) {
      updateField("patientAddressLine1", addressMatch[1].trim())
    }

    const phoneMatch = lower.match(/phone\s+(?:(?:number|is)\s+)?(.+)/i)
    if (phoneMatch) {
      updateField("patientPhone", phoneMatch[1].trim())
    }

    if (!dobMatch && !addressMatch && !phoneMatch) {
      updateField("patientName", text.trim())
    }
  }

  return (
    <div id="control-panel" className="flex h-full flex-col border-r border-border bg-card">


<div className="border-b border-border">
  <div className="flex items-center justify-between px-4 py-3">
    <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Control Panel</h2>
    <Button
      variant="outline"
      size="sm"
      disabled
      className="relative opacity-40 cursor-not-allowed"
    >
      <Mic className="mr-1.5 h-3.5 w-3.5" />
      Global Dictate
    </Button>
  </div>
</div>



      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-6 p-4">
          {/* User / Sender Info*/}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenSender(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">User Info</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => { e.stopPropagation(); router.push("/settings?tab=profile") }}>
                  <Pencil className="mr-1 h-3 w-3" />
                  <span className="text-xs">Edit Info</span>
                </Button>
                {openSender ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
            {!openSender && (
              <button className="w-full text-left mt-1" onClick={() => setOpenSender(true)}>
                <p className="text-sm font-medium text-foreground leading-snug">
                  {[data.senderSalutation, data.senderFirstName, data.senderLastName].filter(Boolean).join(" ")}
                  {data.senderPostNominals ? ` ${data.senderPostNominals}` : ""}
                  {data.senderSpeciality ? ` — ${data.senderSpeciality}` : ""}
                </p>
              </button>
            )}
            {openSender && <div className="flex flex-col gap-2 mt-2">
              <div>
                <Label className="text-xs text-muted-foreground">Salutation</Label>
                {isEditingUserInfo ? (
                  <Select
                    value={data.senderSalutation}
                    onValueChange={(val) => updateField("senderSalutation", val === "None" ? "" : val)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select salutation" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="None">None</SelectItem>
                      <SelectItem value="Dr">Dr</SelectItem>
                      <SelectItem value="Mr">Mr</SelectItem>
                      <SelectItem value="Professor">Professor</SelectItem>
                      <SelectItem value="Associate Professor">Associate Professor</SelectItem>
                      <SelectItem value="Mrs">Mrs</SelectItem>
                      <SelectItem value="Ms">Ms</SelectItem>
                      <SelectItem value="Miss">Miss</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={data.senderSalutation || "—"} readOnly className="bg-muted/50" />
                )}
              </div>
              <div>
                <Label htmlFor="senderFirstName" className="text-xs text-muted-foreground">First Name</Label>
                <Input
                  id="senderFirstName"
                  value={data.senderFirstName}
                  onChange={(e) => updateField("senderFirstName", e.target.value)}
                  placeholder="First name"
                  readOnly={!isEditingUserInfo}
                  className={!isEditingUserInfo ? "bg-muted/50" : ""}
                />
              </div>
              <div>
                <Label htmlFor="senderLastName" className="text-xs text-muted-foreground">Last Name</Label>
                <Input
                  id="senderLastName"
                  value={data.senderLastName}
                  onChange={(e) => updateField("senderLastName", e.target.value)}
                  placeholder="Last name"
                  readOnly={!isEditingUserInfo}
                  className={!isEditingUserInfo ? "bg-muted/50" : ""}
                />
              </div>
              <div>
                <Label htmlFor="senderPostNominals" className="text-xs text-muted-foreground">Post Nominals</Label>
                <Input
                  id="senderPostNominals"
                  value={data.senderPostNominals}
                  onChange={(e) => updateField("senderPostNominals", e.target.value)}
                  placeholder="e.g. BDS MD FRACDS"
                  readOnly={!isEditingUserInfo}
                  className={!isEditingUserInfo ? "bg-muted/50" : ""}
                />
              </div>
              <div>
                <Label htmlFor="senderSpeciality" className="text-xs text-muted-foreground">Speciality / Profession</Label>
                <Input
                  id="senderSpeciality"
                  value={data.senderSpeciality}
                  onChange={(e) => updateField("senderSpeciality", e.target.value)}
                  placeholder="Speciality or profession"
                  readOnly={!isEditingUserInfo}
                  className={!isEditingUserInfo ? "bg-muted/50" : ""}
                />
              </div>
              <div>
                <Label htmlFor="senderAhpraNumber" className="text-xs text-muted-foreground">AHPRA Number</Label>
                <Input
                  id="senderAhpraNumber"
                  value={data.senderAhpraNumber}
                  onChange={(e) => updateField("senderAhpraNumber", e.target.value)}
                  placeholder="AHPRA registration number"
                  readOnly={!isEditingUserInfo}
                  className={!isEditingUserInfo ? "bg-muted/50" : ""}
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Signature</Label>
                <div className="rounded-md border border-border bg-background p-2 flex items-center justify-center mt-1" style={{ height: "80px" }}>
                  {savedSignatureDataUrl ? (
                    <img
                      src={savedSignatureDataUrl}
                      alt="Saved signature"
                      style={{ maxHeight: "70px", maxWidth: "100%", objectFit: "contain" }}
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground italic">No signature saved — draw one and save it</span>
                  )}
                </div>
              </div>

            </div>
            }
          </section>

          <Separator />

          {/* Sender Practice Location */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenSenderPractice(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Sender Practice Location</Label>
              {openSenderPractice ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
            </button>
            {!openSenderPractice && selectedPracticeId && presets.find(p => p.practice_id === selectedPracticeId) && (
              <button className="w-full text-left mt-1" onClick={() => setOpenSenderPractice(true)}>
                <p className="text-xs text-muted-foreground">
                  {presetLabel(presets.find(p => p.practice_id === selectedPracticeId)!)}
                </p>
              </button>
            )}
            {openSenderPractice && <div className="flex flex-col gap-2 mt-2">
              <div>
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Practice Location
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help inline-block ml-1" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>This is a placeholder</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </Label>
                <div className="flex items-center gap-2 mt-1">
                  <Select
                    value={selectedPracticeId?.toString() ?? ""}
                    onValueChange={handlePresetChange}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder={presets.length === 0 ? "No locations saved" : "Choose a location"} />
                    </SelectTrigger>
                    <SelectContent>
                      {presets.map(p => (
                        <SelectItem key={p.practice_id} value={p.practice_id.toString()}>
                          {presetLabel(p)}{p.is_default ? " ★" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    variant="ghost" size="sm" className="h-8 px-2 flex-shrink-0"
                    onClick={() => setPresetModalOpen(true)}
                  >
                    <Pencil className="mr-1 h-3 w-3" />
                    <span className="text-xs">Add New</span>
                  </Button>
                </div>
              </div>

              <div>
                <Label htmlFor="senderClinicName" className="text-xs text-muted-foreground">Clinic Name</Label>
                <Input id="senderClinicName" value={data.senderClinicName}
                  onChange={e => updateField("senderClinicName", e.target.value)} placeholder="Clinic name" />
              </div>
              <div>
                <Label htmlFor="senderWebsite" className="text-xs text-muted-foreground">Practice Website</Label>
                <Input id="senderWebsite" value={data.senderWebsite}
                  onChange={e => updateField("senderWebsite", e.target.value)} placeholder="e.g. www.yourclinic.com.au" />
              </div>
              <div>
                <Label htmlFor="senderAddressLine1" className="text-xs text-muted-foreground">Address Line 1</Label>
                <Input id="senderAddressLine1" value={data.senderAddressLine1}
                  onChange={e => updateField("senderAddressLine1", e.target.value)} placeholder="Address line 1" />
              </div>
              <div>
                <Label htmlFor="senderAddressLine2" className="text-xs text-muted-foreground">Address Line 2</Label>
                <Input id="senderAddressLine2" value={data.senderAddressLine2}
                  onChange={e => updateField("senderAddressLine2", e.target.value)} placeholder="Address line 2" />
              </div>
              <div>
                <Label htmlFor="senderPhone" className="text-xs text-muted-foreground">Phone</Label>
                <Input id="senderPhone" value={data.senderPhone}
                  onChange={e => updateField("senderPhone", e.target.value)} placeholder="Phone number" />
              </div>
              <div>
                <Label htmlFor="senderEmail" className="text-xs text-muted-foreground">Email</Label>
                <Input id="senderEmail" value={data.senderEmail}
                  onChange={e => updateField("senderEmail", e.target.value)} placeholder="Email address" />
              </div>
              <div>
                <Label htmlFor="senderProviderNumber" className="text-xs text-muted-foreground">Provider Number</Label>
                <Input id="senderProviderNumber" value={data.senderProviderNumber}
                  onChange={e => updateField("senderProviderNumber", e.target.value)} placeholder="Provider number" />
              </div>

              <PresetModal
                open={presetModalOpen}
                preset={null}
                onClose={() => setPresetModalOpen(false)}
                onSuccess={(newPreset) => {
                  setPresetModalOpen(false)
                  setPresets(prev => [...prev, newPreset])
                  setSelectedPracticeId(newPreset.practice_id)
                  applyPreset(newPreset)
                }}
              />
            </div>}
          </section>

          <Separator />

          {/* Date */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenDate(o => !o)}>
              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Date</Label>
                {!openDate && (
                  <span className="text-sm text-foreground">{data.date}</span>
                )}
              </div>
              {openDate ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
            </button>
            {openDate && (
              <Input
                type="date"
                className="mt-2"
                value={(() => {
                  const d = new Date(data.date)
                  if (isNaN(d.getTime())) return ""
                  const y = d.getFullYear()
                  const m = String(d.getMonth() + 1).padStart(2, "0")
                  const day = String(d.getDate()).padStart(2, "0")
                  return `${y}-${m}-${day}`
                })()}
                onChange={(e) => {
                  if (!e.target.value) return
                  const [y, m, day] = e.target.value.split("-").map(Number)
                  const d = new Date(y, m - 1, day)
                  updateField("date", d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" }))
                }}
              />
            )}
          </section>

          <Separator />

          {/* Recipient */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenRecipient(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Recipient</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => { e.stopPropagation(); setIsSearchOpen(true) }}>
                  <Search className="mr-1 h-3 w-3" />
                  <span className="text-xs">Search</span>
                </Button>
                {openRecipient ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
            {!openRecipient && [data.recipientSalutation, data.recipientFirstName, data.recipientLastName, data.recipientSpeciality, data.recipientClinicName].some(Boolean) && (
              <button className="w-full text-left mt-1" onClick={() => setOpenRecipient(true)}>
                <p className="text-sm font-medium text-foreground leading-snug">
                  {[data.recipientSalutation, data.recipientFirstName, data.recipientLastName].filter(Boolean).join(" ")}
                  {data.recipientSpeciality ? ` — ${data.recipientSpeciality}` : ""}
                </p>
                {data.recipientClinicName && (
                  <p className="text-xs text-muted-foreground mt-0.5">{data.recipientClinicName}</p>
                )}
              </button>
            )}
            {!openRecipient && (
              <>
                {([
                  { sal: data.cc1Salutation, first: data.cc1FirstName, last: data.cc1LastName, clinic: data.cc1ClinicName, spec: data.cc1Speciality },
                  { sal: data.cc2Salutation, first: data.cc2FirstName, last: data.cc2LastName, clinic: data.cc2ClinicName, spec: data.cc2Speciality },
                  { sal: data.cc3Salutation, first: data.cc3FirstName, last: data.cc3LastName, clinic: data.cc3ClinicName, spec: data.cc3Speciality },
                  { sal: data.cc4Salutation, first: data.cc4FirstName, last: data.cc4LastName, clinic: data.cc4ClinicName, spec: data.cc4Speciality },
                ] as { sal: string; first: string; last: string; clinic: string; spec: string }[])
                  .filter(cc => cc.sal && cc.first && cc.last && cc.clinic)
                  .map((cc, i) => (
                    <div key={i} className="mt-1 pl-2 border-l-2 border-muted">
                      <p style={{ fontSize: "12px" }} className="font-medium text-foreground leading-snug">
                        CC: {[cc.sal, cc.first, cc.last].filter(Boolean).join(" ")}
                        {cc.spec ? ` — ${cc.spec}` : ""}
                      </p>
                      <p style={{ fontSize: "11px" }} className="text-muted-foreground mt-0.5">{cc.clinic}</p>
                    </div>
                  ))}
              </>
            )}
            {openRecipient && <div className="flex flex-col gap-2 mt-2">
              <div>
                <Label className="text-xs text-muted-foreground">Select Recipient</Label>
                <Select onValueChange={selectRecipient}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a recipient" />
                  </SelectTrigger>
                  <SelectContent>
                    {SAVED_RECIPIENTS.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Salutation</Label>
                <Select
                  value={data.recipientSalutation}
                  onValueChange={(val) => updateField("recipientSalutation", val === "None" ? "" : val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select salutation" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="None">None</SelectItem>
                    <SelectItem value="Dr">Dr</SelectItem>
                    <SelectItem value="Mr">Mr</SelectItem>
                    <SelectItem value="Professor">Professor</SelectItem>
                    <SelectItem value="Associate Professor">Associate Professor</SelectItem>
                    <SelectItem value="Mrs">Mrs</SelectItem>
                    <SelectItem value="Ms">Ms</SelectItem>
                    <SelectItem value="Miss">Miss</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="recipientFirstName" className="text-xs text-muted-foreground">First Name</Label>
                <Input
                  id="recipientFirstName"
                  value={data.recipientFirstName}
                  onChange={(e) => updateField("recipientFirstName", e.target.value)}
                  placeholder="First name"
                />
              </div>
              <div>
                <Label htmlFor="recipientLastName" className="text-xs text-muted-foreground">Last Name</Label>
                <Input
                  id="recipientLastName"
                  value={data.recipientLastName}
                  onChange={(e) => updateField("recipientLastName", e.target.value)}
                  placeholder="Last name"
                />
              </div>
              <div>
                <Label htmlFor="recipientSpeciality" className="text-xs text-muted-foreground">Speciality / Profession</Label>
                <Input
                  id="recipientSpeciality"
                  value={data.recipientSpeciality}
                  onChange={(e) => updateField("recipientSpeciality", e.target.value)}
                  placeholder="Speciality or profession"
                />
              </div>
              <div>
                <Label htmlFor="recipientClinicName" className="text-xs text-muted-foreground">Clinic Name / Department Name</Label>
                <Input
                  id="recipientClinicName"
                  value={data.recipientClinicName}
                  onChange={(e) => updateField("recipientClinicName", e.target.value)}
                  placeholder="Clinic name"
                />
              </div>
              <div>
                <Label htmlFor="recipientClinicAddressLine1" className="text-xs text-muted-foreground">Clinic Address Line 1</Label>
                <Input
                  id="recipientClinicAddressLine1"
                  value={data.recipientClinicAddressLine1}
                  onChange={(e) => updateField("recipientClinicAddressLine1", e.target.value)}
                  placeholder="Address line 1"
                />
              </div>
              <div>
                <Label htmlFor="recipientClinicAddressLine2" className="text-xs text-muted-foreground">Clinic Address Line 2</Label>
                <Input
                  id="recipientClinicAddressLine2"
                  value={data.recipientClinicAddressLine2}
                  onChange={(e) => updateField("recipientClinicAddressLine2", e.target.value)}
                  placeholder="Address line 2"
                />
              </div>
              <div>
                <Label htmlFor="recipientPhone" className="text-xs text-muted-foreground">Phone</Label>
                <Input
                  id="recipientPhone"
                  value={data.recipientPhone}
                  onChange={(e) => updateField("recipientPhone", e.target.value)}
                  placeholder="Phone number"
                />
              </div>
              <div>
                <Label htmlFor="recipientEmail" className="text-xs text-muted-foreground">Email</Label>
                <Input
                  id="recipientEmail"
                  value={data.recipientEmail}
                  onChange={(e) => updateField("recipientEmail", e.target.value)}
                  placeholder="Email address"
                />
              </div>

              {/* Extra CC Recipients */}
              {extraRecipients.map((slot) => {
                const isOpen = openCC[slot] ?? false
                const d = data as unknown as Record<string, string>
                const displayName = [d[`${slot}Salutation`], d[`${slot}FirstName`], d[`${slot}LastName`]].filter(Boolean).join(" ") || "New Recipient"
                const slotColors: Record<CCSlot, { bg: string; text: string }> = {
                  cc1: { bg: "#dbeafe", text: "#1e3a5f" },
                  cc2: { bg: "#dcfce7", text: "#14532d" },
                  cc3: { bg: "#fef9c3", text: "#713f12" },
                  cc4: { bg: "#fce7f3", text: "#6d1b3b" },
                }
                const { bg, text } = slotColors[slot]
                return (
                  <div key={slot} className="border-l-2 border-border pl-3 mt-2">
                    <div
                      className="flex items-center justify-between px-2 py-1 rounded cursor-pointer"
                      style={{ backgroundColor: bg }}
                      onClick={() => setOpenCC(prev => ({ ...prev, [slot]: !prev[slot] }))}
                    >
                      <span className="text-xs font-medium" style={{ color: text }}>{displayName}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className="h-6 px-2 flex items-center gap-1 rounded hover:bg-black/10 text-xs font-medium"
                          style={{ color: text }}
                          onClick={(e) => { e.stopPropagation(); setCCSearchSlot(slot) }}
                        >
                          <Search className="h-3 w-3" />
                          Search
                        </button>
                        <button
                          type="button"
                          className="h-6 w-6 flex items-center justify-center rounded hover:bg-black/10"
                          style={{ color: text }}
                          onClick={(e) => {
                            e.stopPropagation()
                            clearCCSlot(slot)
                            setExtraRecipients(prev => prev.filter(s => s !== slot))
                            setOpenCC(prev => { const n = { ...prev }; delete n[slot]; return n })
                          }}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                        {isOpen ? <ChevronUp className="h-3 w-3" style={{ color: text }} /> : <ChevronDown className="h-3 w-3" style={{ color: text }} />}
                      </div>
                    </div>
                    {isOpen && (
                      <div className="flex flex-col gap-2 mt-2">
                        <div>
                          <Label className="text-xs text-muted-foreground">Salutation</Label>
                          <Select
                            value={d[`${slot}Salutation`]}
                            onValueChange={(val) => updateField(`${slot}Salutation` as any, val === "None" ? "" : val)}
                          >
                            <SelectTrigger><SelectValue placeholder="Select salutation" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="None">None</SelectItem>
                              <SelectItem value="Dr">Dr</SelectItem>
                              <SelectItem value="Mr">Mr</SelectItem>
                              <SelectItem value="Professor">Professor</SelectItem>
                              <SelectItem value="Associate Professor">Associate Professor</SelectItem>
                              <SelectItem value="Mrs">Mrs</SelectItem>
                              <SelectItem value="Ms">Ms</SelectItem>
                              <SelectItem value="Miss">Miss</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">First Name</Label>
                          <Input
                            value={d[`${slot}FirstName`]}
                            onChange={(e) => updateField(`${slot}FirstName` as any, e.target.value)}
                            placeholder="First name"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Last Name</Label>
                          <Input
                            value={d[`${slot}LastName`]}
                            onChange={(e) => updateField(`${slot}LastName` as any, e.target.value)}
                            placeholder="Last name"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Speciality / Profession</Label>
                          <Input
                            value={d[`${slot}Speciality`]}
                            onChange={(e) => updateField(`${slot}Speciality` as any, e.target.value)}
                            placeholder="Speciality or profession"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Clinic Name / Department Name</Label>
                          <Input
                            value={d[`${slot}ClinicName`]}
                            onChange={(e) => updateField(`${slot}ClinicName` as any, e.target.value)}
                            placeholder="Clinic name"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Clinic Address Line 1</Label>
                          <Input
                            value={d[`${slot}ClinicAddressLine1`]}
                            onChange={(e) => updateField(`${slot}ClinicAddressLine1` as any, e.target.value)}
                            placeholder="Address line 1"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Clinic Address Line 2</Label>
                          <Input
                            value={d[`${slot}ClinicAddressLine2`]}
                            onChange={(e) => updateField(`${slot}ClinicAddressLine2` as any, e.target.value)}
                            placeholder="Address line 2"
                          />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Email</Label>
                          <Input
                            value={d[`${slot}Email`]}
                            onChange={(e) => updateField(`${slot}Email` as any, e.target.value)}
                            placeholder="Email address"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
              {extraRecipients.length < 4 && (
                <button
                  type="button"
                  className="w-full text-left text-xs text-muted-foreground hover:text-foreground pt-2"
                  onClick={addRecipient}
                >
                  + Add Recipient
                </button>
              )}
            </div>
            }
          </section>

          <Separator />

          {/* Patient Information */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenPatient(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Patient Information</Label>
              <div className="flex items-center gap-1">
                <Button variant={isDictatingPatient ? "default" : "ghost"} size="sm"
                  className={isDictatingPatient ? "h-6 px-2 bg-destructive text-destructive-foreground hover:bg-destructive/90" : "h-6 px-2"}
                  onClick={e => { e.stopPropagation(); startPatientDictation() }}>
                  <Mic className="mr-1 h-3 w-3" />
                  <span className="text-xs">{isDictatingPatient ? "Stop" : "Dictate"}</span>
                </Button>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-muted-foreground hover:text-destructive"
                  onClick={e => { e.stopPropagation(); handleClearPatient() }} title="Clear patient info">
                  <Trash2 className="mr-1 h-3 w-3" />
                  <span className="text-xs">Clear</span>
                </Button>
                {openPatient ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>

            {!openPatient && data.patientName && data.patientDOB && data.patientPhone && (
              <button className="w-full text-left mt-1" onClick={() => setOpenPatient(true)}>
                <p className="text-sm font-medium text-foreground leading-snug">{data.patientName}</p>
                <p className="text-xs text-muted-foreground mt-0.5">DOB: {data.patientDOB} — Ph: {data.patientPhone}</p>
              </button>
            )}



            {openPatient && <div className="flex flex-col gap-2 mt-2">
              <div>
                <Label htmlFor="patientName" className="text-xs text-muted-foreground">Name</Label>
                <Input
                  id="patientName"
                  value={data.patientName}
                  onChange={(e) => updateField("patientName", e.target.value)}
                  placeholder="Patient full name"
                />
              </div>
              <div>
                <Label htmlFor="patientDOB" className="text-xs text-muted-foreground">Date of Birth</Label>
                <Input
                  id="patientDOB"
                  type="date"
                  value={data.patientDOB}
                  onChange={(e) => updateField("patientDOB", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="patientAddressLine1" className="text-xs text-muted-foreground">Address Line 1</Label>
                <Input
                  id="patientAddressLine1"
                  value={data.patientAddressLine1}
                  onChange={(e) => updateField("patientAddressLine1", e.target.value)}
                  placeholder="Address line 1"
                />
              </div>
              <div>
                <Label htmlFor="patientAddressLine2" className="text-xs text-muted-foreground">Address Line 2</Label>
                <Input
                  id="patientAddressLine2"
                  value={data.patientAddressLine2}
                  onChange={(e) => updateField("patientAddressLine2", e.target.value)}
                  placeholder="Address line 2"
                />
              </div>
              <div>
                <Label htmlFor="patientPhone" className="text-xs text-muted-foreground">Phone Number</Label>
                <Input
                  id="patientPhone"
                  value={data.patientPhone}
                  onChange={(e) => updateField("patientPhone", e.target.value)}
                  placeholder="Phone number"
                />
              </div>
            </div>
            }
          </section>

          <Separator />

          {/* Body */}
          <section>
            <div className="w-full flex items-center justify-between py-1">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Body</Label>
              <div className="flex items-center gap-1">
                <Button
                  variant={isDictatingBody ? "default" : "ghost"}
                  size="sm"
                  className={`h-6 px-2 ${isDictatingBody ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}`}
                  onClick={() => startBodyDictation()}
                >
                  {isDictatingBody
                    ? <><span className="mr-1.5 h-2 w-2 rounded-full bg-white animate-pulse inline-block" /><span className="text-xs">Listening…</span></>
                    : <><Mic className="mr-1 h-3 w-3" /><span className="text-xs">Dictate</span></>
                  }
                </Button>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-violet-600 hover:text-violet-700 hover:bg-violet-50"
                  onClick={() => handlePolishBody()}
                  disabled={isPolishingBody || isDictatingBody}
                  title="Polish body text with AI">
                  {isPolishingBody
                    ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" /><span className="text-xs">Polishing…</span></>
                    : <><Sparkles className="mr-1 h-3 w-3" /><span className="text-xs">Polish</span></>
                  }
                </Button>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-muted-foreground hover:text-destructive"
                  onClick={() => handleClearBody()} title="Clear body text">
                  <Trash2 className="mr-1 h-3 w-3" />
                  <span className="text-xs">Clear</span>
                </Button>
              </div>
            </div>
            <div className="mt-2 rounded-md border border-input overflow-hidden">
              {/* Formatting toolbar */}
              <div className="flex items-center gap-0.5 border-b border-input bg-muted/40 px-1.5 py-1">
                {([
                  { cmd: "bold",      label: "B", cls: "font-bold"  },
                  { cmd: "italic",    label: "I", cls: "italic"     },
                  { cmd: "underline", label: "U", cls: "underline"  },
                ] as { cmd: string; label: string; cls: string }[]).map(({ cmd, label, cls }) => (
                  <button
                    key={cmd}
                    type="button"
                    onMouseDown={e => { e.preventDefault(); toggleFormat(cmd) }}
                    className={`h-6 w-6 text-xs rounded flex items-center justify-center ${cls} transition-colors ${
                      activeFormats.has(cmd)
                        ? "bg-foreground text-background"
                        : "text-foreground hover:bg-muted"
                    }`}
                    title={`${label} (Ctrl+${label})`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {/* Rich text editor */}
              <div className="relative">
                <div
                  ref={bodyEditorRef}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={handleBodyInput}
                  onSelect={updateActiveFormats}
                  onKeyUp={updateActiveFormats}
                  className="min-h-[280px] p-3 text-sm focus:outline-none leading-relaxed"
                  style={{ fontFamily: "'Georgia', serif" }}
                />
                {(!data.body || data.body.replace(/<[^>]+>/g, "").trim() === "") && (
                  <p className="absolute top-3 left-3 text-sm text-muted-foreground pointer-events-none select-none">
                    Enter the letter body text here, or use dictation...
                  </p>
                )}
              </div>
            </div>
          </section>

          <Separator />

          {/* Styles */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenStyles(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Styles</Label>
              {openStyles ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
            </button>
            {openStyles && (
              <div className="flex flex-col gap-2 mt-2">
                <div>
                  <Label className="text-xs text-muted-foreground">Header &amp; Footer Colour</Label>
                  <Select value={data.colorScheme} onValueChange={(v) => updateField("colorScheme", v)}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.entries(COLOR_SCHEMES) as [ColorSchemeKey, typeof COLOR_SCHEMES[ColorSchemeKey]][]).map(([key, scheme]) => (
                        <SelectItem key={key} value={key}>
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block w-3 h-3 rounded-sm border border-border flex-shrink-0"
                              style={{ backgroundColor: scheme.background, borderColor: scheme.accent }}
                            />
                            <span>{{
                              green: "Forest Green",
                              blue: "Sky Blue",
                              grey: "Slate Grey",
                              pink: "Soft Pink",
                              orange: "Warm Orange",
                              cyan: "Ocean Cyan",
                              magenta: "Berry Magenta",
                              purple: "Lavender Purple",
                            }[key]}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </section>

        </div>
      </ScrollArea>
      <RecipientSearchDialog
        open={isSearchOpen}
        onOpenChange={setIsSearchOpen}
        onSelect={handleRecipientSelect}
      />
      <RecipientSearchDialog
        open={ccSearchSlot !== null}
        onOpenChange={(open) => { if (!open) setCCSearchSlot(null) }}
        onSelect={(result) => { if (ccSearchSlot) handleCCSelect(ccSearchSlot, result) }}
      />

{/* Global Dictation Popup */}
{showDictationPopup && (
  <GlobalDictationPopup
    onClose={() => setShowDictationPopup(false)}
    onSave={(fields: ParsedFields, _rawText: string) => {
     console.log("Parsed fields from backend:", JSON.stringify(fields, null, 2))
      // ── Recipient ──
      setRecipientSearchInitial({
  firstName:  fields.recipientFirstName || "",
  lastName:   fields.recipientLastName  || "",
  speciality: fields.recipientSpecialty || "",
  suburb:     fields.recipientSuburb    || "",
})
console.log("Recipient search initial:", {
  firstName:  fields.recipientFirstName,
  lastName:   fields.recipientLastName,
  speciality: fields.recipientSpecialty,
  suburb:     fields.recipientSuburb,
})

      // ── Patient ──
      if (fields.patientName)  updateField("patientName",  fields.patientName)
      if (fields.patientDOB)   updateField("patientDOB",   fields.patientDOB)
      if (fields.patientPhone) updateField("patientPhone", fields.patientPhone)
      // ── Body ──
      if (fields.body) updateField("body", (data.body ? data.body + "\n\n" : "") + fields.body)
      // ── Sender → email-based lookup, fall back to Claude extraction ──
    console.log("Calling sender-lookup...")
fetch(`${API_URL}/api/ai/sender-lookup?email=${encodeURIComponent(data.senderEmail || "")}`, { credentials: "include" })
  .then(res => res.json())
  .then(result => {
    console.log("Sender lookup result:", JSON.stringify(result, null, 2))
    const p = result.practitioner
    setSenderSearchInitial({
      firstName:    p?.first_name || data.senderFirstName,
      lastName:     p?.last_name  || data.senderLastName,
      speciality:   p?.speciality || data.senderSpeciality,
      suburb:       undefined,
    })
    setSenderSearchOpen(true)
  })
  .catch(() => {
    setSenderSearchInitial({
      firstName:    data.senderFirstName,
      lastName:     data.senderLastName,
      speciality:   data.senderSpeciality,
      suburb:       undefined,
    })
   setSenderSearchOpen(true)   // 👈 add this
  })
    }}
  />
)}

{/* Sender Match Dialog */}
<SenderSearchDialog
  open={senderSearchOpen}
  onOpenChange={setSenderSearchOpen}
  initial={senderSearchInitial}
  onSelect={(result) => {
    updateField("senderSalutation",    result.salutation    || "Dr")
    updateField("senderFirstName",     result.first_name    || "")
    updateField("senderLastName",      result.last_name     || "")
    updateField("senderSpeciality",    result.speciality    || "")
    updateField("senderClinicName",    result.practice_name || "")
    updateField("senderAddressLine1",
      [result.street_no, result.street_name, result.street_type].filter(Boolean).join(" "))
    updateField("senderAddressLine2",
      [result.suburb, result.post_code].filter(Boolean).join(" "))
    updateField("senderPhone", result.practitioner_phone_no || "")
    updateField("senderEmail", result.practitioner_email    || "")
    updateField("senderAhpraNumber", result.ahpra_no        || "")



    setTimeout(() => setRecipientSearchOpen(true), 150)
  }}
  />{/* Recipient Match Dialog — triggered by dictation */}
  <RecipientSearchDialog
    open={recipientSearchOpen}
    onOpenChange={setRecipientSearchOpen}
    onSelect={handleRecipientSelect}
    initialValues={recipientSearchInitial}
  />

    </div>
  )
}
