"use client"

import { RecipientSearchDialog } from "@/components/recipient-search-dialog"
import { useLetterData } from "@/lib/letter-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
  Plus,
  X,
  ImagePlus,
  Sparkles,
  Trash2,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react"
import { SignaturePad } from "@/components/signature-pad"
import { ScreenshotPanel } from "@/components/screenshot-panel"

import { GlobalDictationPopup, type ParsedFields } from "@/components/global-dictation-popup"
import { SenderSearchDialog, type SenderSearchInitial } from "@/components/sender-search-dialog"
import { API_URL } from "@/lib/config"

import { useRef, useState, useEffect } from "react"
import { SpeechRecognition, SpeechRecognitionEvent } from "types/speech-recognition" // Assuming SpeechRecognition and SpeechRecognitionEvent are declared in a types file
import { SenderConfirmDialog, type SenderCandidate } from "@/components/sender-confirm-dialog"
const SAVED_SENDERS = [
  {
    id: "chan-adelaide-tooth",
    label: "Andrew Chan - Adelaide Tooth Removals",
    salutation: "Dr",
    firstName: "Andrew",
    lastName: "Chan",
    postNominals: "BDS MD FRACDS",
    speciality: "Dentist / Medical Doctor",
    clinicName: "Adelaide Tooth Removals & Dental Implants",
    addressLine1: "480 Specialist Centre",
    addressLine2: "480 North East Rd, Windsor Gardens, SA 5082",
    phone: "(08) 8164 5546",
    email: "adelaidetoothremovals@gmail.com",
    providerNumber: "419780XK",
  },
  {
    id: "chan-royal-adelaide",
    label: "Andrew Chan - Royal Adelaide Hospital",
    salutation: "Dr",
    firstName: "Andrew",
    lastName: "Chan",
    postNominals: "BDS MD FRACDS",
    speciality: "Dentist / Medical Doctor",
    clinicName: "Royal Adelaide Hospital, Oral & Maxillofacial Surgery Department",
    addressLine1: "Royal Adelaide Hospital, Oral & Maxillofacial Surgery Department",
    addressLine2: "200 South Terrace, Adelaide, SA, 5000",
    phone: "",
    email: "andrew.chan@rah.sa.gov.au",
    providerNumber: "419780XK",
  },
  {
    id: "chan-health-partners",
    label: "Andrew Chan - Health Partners, Modbury",
    salutation: "Dr",
    firstName: "Andrew",
    lastName: "Chan",
    postNominals: "BDS MD FRACDS",
    speciality: "Dentist / Medical Doctor",
    clinicName: "Health Partners Modbury",
    addressLine1: "Health Partners, Modbury",
    addressLine2: "56 Landers Rd, Modbury, SA 5087",
    phone: "",
    email: "admin@healthpartners.modbury.com.au",
    providerNumber: "419780XK",
  },
]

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

const DEEPGRAM_API_KEY = "0a24be660662c358051b6a32a5a69742cf8d6b0b"

export function ControlPanel({ onScreenshotSelectionChange }: { onScreenshotSelectionChange?: (files: any[]) => void }) {
  const { data, updateField } = useLetterData()
  const handleScreenshotSelectionChange = (files: any[]) => { onScreenshotSelectionChange?.(files) }
  const [isGlobalDictating, setIsGlobalDictating] = useState(false)
  const [showDictationPopup, setShowDictationPopup] = useState(false)
  const [isDictatingBody, setIsDictatingBody] = useState(false)
  const [isDictatingPatient, setIsDictatingPatient] = useState(false)
  const [isEditingUserInfo, setIsEditingUserInfo] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isCC2SearchOpen, setIsCC2SearchOpen] = useState(false)
  const [signatureMode, setSignatureMode] = useState<"image" | "draw">("image")
  const [isPolishing, setIsPolishing] = useState(false)

 const [senderSearchOpen, setSenderSearchOpen] = useState(false)
 const [senderSearchInitial, setSenderSearchInitial] = useState<SenderSearchInitial>({})

 const [recipientSearchOpen, setRecipientSearchOpen] = useState(false)
 const [recipientSearchInitial, setRecipientSearchInitial] = useState<Record<string, string>>({})

  const [polishError, setPolishError] = useState("")
  const [interimText, setInterimText] = useState("")
  const [dictationEngine, setDictationEngine] = useState<"deepgram" | "webkit">("deepgram")

  // ── Collapsible section states (all collapsed on load) ──────────────────
  const [openSender, setOpenSender]           = useState(false)
  const [openPresets, setOpenPresets]         = useState(false)
  const [openHeader, setOpenHeader]           = useState(false)
  const [openDate, setOpenDate]               = useState(false)
  const [openRecipient, setOpenRecipient]     = useState(false)
  const [openCC2, setOpenCC2]                 = useState(false)
  const [openPatient, setOpenPatient]         = useState(false)
  const [openBody, setOpenBody]               = useState(false)
  const [openSignature, setOpenSignature]     = useState(false)
  const [openFooter, setOpenFooter]           = useState(false)
  const [openScreenshots, setOpenScreenshots] = useState(false)
  const confirmedBodyRef = useRef<string>("")
  const recognitionRef = useRef<SpeechRecognition | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const bodyRef = useRef<string>("")


  // Keep bodyRef in sync so dictation callbacks always see latest value
  bodyRef.current = data.body

  async function handlePolishBody() {
    if (!data.body.trim()) return
    setIsPolishing(true)
    setPolishError("")
    try {
      const res = await fetch(`${API_URL}/api/ai/polish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: data.body }),
      })
      const result = await res.json()
      if (result.success) {
        updateField("body", result.polished)
      } else {
        setPolishError(result.error || "Failed to polish text.")
      }
    } catch {
      setPolishError("Could not connect to backend.")
    } finally {
      setIsPolishing(false)
    }
  }
function handleResetAll() {
  // Sender — clear everything including personal fields
  updateField("senderSalutation", "")
  updateField("senderFirstName", "")
  updateField("senderLastName", "")
  updateField("senderPostNominals", "")
  updateField("senderSpeciality", "")
  updateField("senderAhpraNumber", "")
  updateField("senderClinicName", "")
  updateField("senderAddressLine1", "")
  updateField("senderAddressLine2", "")
  updateField("senderPhone", "")
  updateField("senderEmail", "")
  updateField("senderProviderNumber", "")
  // Recipient
  updateField("recipientSalutation", "Dr")
  updateField("recipientFirstName", "")
  updateField("recipientLastName", "")
  updateField("recipientSpeciality", "")
  updateField("recipientClinicName", "")
  updateField("recipientClinicAddressLine1", "")
  updateField("recipientClinicAddressLine2", "")
  updateField("recipientPhone", "")
  updateField("recipientEmail", "")
  // CC2
  updateField("cc2FirstName", "")
  updateField("cc2LastName", "")
  updateField("cc2ClinicName", "")
  updateField("cc2ClinicAddressLine1", "")
  updateField("cc2ClinicAddressLine2", "")
  updateField("cc2Phone", "")
  updateField("cc2Email", "")
  // Patient
  updateField("patientName", "")
  updateField("patientDOB", "")
  updateField("patientAddressLine1", "")
  updateField("patientAddressLine2", "")
  updateField("patientPhone", "")
  // Body & date
  updateField("body", "")
  updateField("date", "")
  updateField("signatureImage", "")
  setSignatureMode("image")
  setPolishError("")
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
    setPolishError("")
  }

  function handleRecipientSelect(result: any) {
    updateField("recipientSalutation", result.salutation || "Dr")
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

  function handleCC2Select(result: any) {
    updateField("cc2Salutation", result.salutation || "Dr")
    updateField("cc2FirstName", result.first_name || "")
    updateField("cc2LastName", result.last_name || "")
    updateField("cc2Speciality", result.speciality || "")
    updateField("cc2ClinicName", result.practice_name || "")
    updateField("cc2ClinicAddressLine1",
      [result.street_no, result.street_name, result.street_type]
        .filter(Boolean).join(" "))
    updateField("cc2ClinicAddressLine2",
      [result.suburb, result.post_code]
        .filter(Boolean).join(" "))
    updateField("cc2Phone", result.practitioner_phone_no || "")
    updateField("cc2Email", result.practitioner_email || "")
  }

  function selectSender(senderId: string) {
    const sender = SAVED_SENDERS.find((s) => s.id === senderId)
    if (!sender) return
    updateField("senderClinicName", sender.clinicName)
    updateField("senderAddressLine1", sender.addressLine1)
    updateField("senderAddressLine2", sender.addressLine2)
    updateField("senderPhone", sender.phone)
    updateField("senderEmail", sender.email)
    updateField("senderProviderNumber", sender.providerNumber)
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

  function selectCC2Recipient(recipientId: string) {
    if (recipientId === "none") {
      updateField("cc2Salutation", "")
      updateField("cc2FirstName", "")
      updateField("cc2LastName", "")
      updateField("cc2ClinicName", "")
      updateField("cc2ClinicAddressLine1", "")
      updateField("cc2ClinicAddressLine2", "")
      updateField("cc2Phone", "")
      updateField("cc2Email", "")
      return
    }
    const recipient = SAVED_RECIPIENTS.find((r) => r.id === recipientId)
    if (!recipient) return
    updateField("cc2Salutation", recipient.salutation)
    updateField("cc2FirstName", recipient.firstName)
    updateField("cc2LastName", recipient.lastName)
    updateField("cc2ClinicName", recipient.clinicName)
    updateField("cc2ClinicAddressLine1", recipient.clinicAddressLine1)
    updateField("cc2ClinicAddressLine2", recipient.clinicAddressLine2)
    updateField("cc2Phone", recipient.phone)
    updateField("cc2Email", recipient.email)
  }

  async function startDeepgramDictation() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      confirmedBodyRef.current = bodyRef.current

      const ws = new WebSocket(
        `wss://api.deepgram.com/v1/listen?language=en-AU&model=nova-2-medical&punctuate=true&interim_results=true`,
        ["token", DEEPGRAM_API_KEY]
      )

      ws.onopen = () => {
        setIsDictatingBody(true)
        const mediaRecorder = new MediaRecorder(stream, { mimeType: "audio/webm" })
        mediaRecorder.ondataavailable = (e) => {
          if (ws.readyState === WebSocket.OPEN) ws.send(e.data)
        }
        mediaRecorder.start(250)
        mediaRecorderRef.current = mediaRecorder
      }

      ws.onmessage = (msg) => {
        const data = JSON.parse(msg.data)
        const transcript = data?.channel?.alternatives?.[0]?.transcript
        if (!transcript) return

        if (data.is_final) {
          confirmedBodyRef.current = confirmedBodyRef.current + transcript + " "
          bodyRef.current = confirmedBodyRef.current
          setInterimText("")
          updateField("body", confirmedBodyRef.current)
        } else {
          setInterimText(transcript)
          updateField("body", confirmedBodyRef.current + transcript)
        }
      }

      ws.onerror = () => {
        setInterimText("")
        setIsDictatingBody(false)
        stream.getTracks().forEach(t => t.stop())
      }

      ws.onclose = () => {
        setInterimText("")
        setIsDictatingBody(false)
        stream.getTracks().forEach(t => t.stop())
      }

      wsRef.current = ws
    } catch {
      alert("Microphone access denied.")
    }
  }

  function stopDeepgramDictation() {
    mediaRecorderRef.current?.stop()
    wsRef.current?.close()
  }

  function startBodyDictation() {
    if (isDictatingBody) {
      if (dictationEngine === "deepgram") stopDeepgramDictation()
      else recognitionRef.current?.stop()
      setIsDictatingBody(false)
      return
    }

    if (dictationEngine === "deepgram") {
      startDeepgramDictation()
      return
    }

    // WebKit fallback
    const SpeechRecognitionClass =
      (window as unknown as { SpeechRecognition?: typeof SpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition

    if (!SpeechRecognitionClass) {
      alert("Speech recognition is not supported in this browser.")
      return
    }

    const recognition = new SpeechRecognitionClass()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = "en-AU"
    confirmedBodyRef.current = bodyRef.current

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let finalTranscript = ""
      let interimTranscript = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript
        if (event.results[i].isFinal) finalTranscript += transcript
        else interimTranscript += transcript
      }
      if (finalTranscript) {
        confirmedBodyRef.current = confirmedBodyRef.current + finalTranscript
        bodyRef.current = confirmedBodyRef.current
        setInterimText("")
      }
      if (interimTranscript) setInterimText(interimTranscript)
      updateField("body", confirmedBodyRef.current + interimTranscript)
    }

    recognition.onerror = () => { setInterimText(""); setIsDictatingBody(false) }
    recognition.onend = () => { setInterimText(""); setIsDictatingBody(false) }
    recognitionRef.current = recognition
    recognition.start()
    setIsDictatingBody(true)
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

  function startGlobalDictation() {
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
      alert("Speech recognition is not supported in this browser.")
      return
    }

    const SpeechRecognitionClass =
      (window as unknown as { SpeechRecognition?: typeof SpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition

    if (!SpeechRecognitionClass) return

    if (isGlobalDictating) {
      recognitionRef.current?.stop()
      setIsGlobalDictating(false)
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
      // Parse the global dictation and fill fields
      parseGlobalDictation(transcript)
    }

    recognition.onerror = () => {
      setIsGlobalDictating(false)
    }

    recognition.onend = () => {
      setIsGlobalDictating(false)
    }

    recognitionRef.current = recognition
    recognition.start()
    setIsGlobalDictating(true)
  }

  function parseGlobalDictation(text: string) {
    const lower = text.toLowerCase()

    // Try to extract recipient info
    const recipientMatch = lower.match(/recipient\s+(?:is\s+)?(?:dr\.?\s+)?(.+?)(?:at|from|$)/i)
    if (recipientMatch) {
      const name = recipientMatch[1].trim().split(" ")
      if (name.length >= 2) {
        updateField("recipientFirstName", name[0])
        updateField("recipientLastName", name.slice(1).join(" "))
      }
    }

    // Try to extract patient info
    const patientMatch = lower.match(/patient\s+(?:is\s+)?(.+?)(?:born|dob|date of birth|address|$)/i)
    if (patientMatch) {
      updateField("patientName", patientMatch[1].trim())
    }

    const dobMatch = lower.match(/(?:born|dob|date of birth)\s+(?:is\s+)?(.+?)(?:address|phone|$)/i)
    if (dobMatch) {
      updateField("patientDOB", dobMatch[1].trim())
    }

    // Otherwise append to body
    if (!recipientMatch && !patientMatch && !dobMatch) {
      updateField("body", data.body + " " + text)
    }
  }

  return (
    <div id="control-panel" className="flex h-full flex-col border-r border-border bg-card">


<div className="flex items-center justify-between border-b border-border px-4 py-3">
  <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Control Panel</h2>
  <div className="flex items-center gap-2">
    <Button
      variant="ghost"
      size="sm"
      onClick={handleResetAll}
      className="h-7 px-2 text-muted-foreground hover:text-destructive"
      title="Reset all fields"
    >
      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
      <span className="text-xs">Reset All</span>
    </Button>
    <Button
      variant={showDictationPopup ? "default" : "outline"}
      size="sm"
      onClick={() => setShowDictationPopup(true)}
      className={`relative ${showDictationPopup ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}`}
    >
      {showDictationPopup && (
        <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-red-500 animate-ping" />
      )}
      <Mic className="mr-1.5 h-3.5 w-3.5" />
      {showDictationPopup ? "Dictating…" : "Dictate"}
    </Button>
  </div>
</div>



      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-6 p-4">
          {/* User / Sender Information */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenSender(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">User / Sender Information</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => { e.stopPropagation(); setIsEditingUserInfo(!isEditingUserInfo) }}>
                  <Pencil className="mr-1 h-3 w-3" />
                  <span className="text-xs">{isEditingUserInfo ? "Done" : "Edit Info"}</span>
                </Button>
                {openSender ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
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
            </div>
            }
          </section>

          <Separator />

          {/* Sender Presets */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenPresets(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Sender Presets</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => e.stopPropagation()}>
                  <Pencil className="mr-1 h-3 w-3" />
                  <span className="text-xs">Add/Edit</span>
                </Button>
                {openPresets ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
            {openPresets && <div className="flex flex-col gap-2 mt-2">
              <div>
                <Label className="text-xs text-muted-foreground">Select Sender Preset</Label>
                <Select defaultValue="chan-adelaide-tooth" onValueChange={selectSender}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a sender preset" />
                  </SelectTrigger>
                  <SelectContent>
                    {SAVED_SENDERS.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="senderClinicName" className="text-xs text-muted-foreground">Clinic Name / Department Name</Label>
                <Input
                  id="senderClinicName"
                  value={data.senderClinicName}
                  onChange={(e) => updateField("senderClinicName", e.target.value)}
                  placeholder="Clinic name"
                />
              </div>
              <div>
                <Label htmlFor="senderAddressLine1" className="text-xs text-muted-foreground">Clinic Address Line 1</Label>
                <Input
                  id="senderAddressLine1"
                  value={data.senderAddressLine1}
                  onChange={(e) => updateField("senderAddressLine1", e.target.value)}
                  placeholder="Address line 1"
                />
              </div>
              <div>
                <Label htmlFor="senderAddressLine2" className="text-xs text-muted-foreground">Clinic Address Line 2</Label>
                <Input
                  id="senderAddressLine2"
                  value={data.senderAddressLine2}
                  onChange={(e) => updateField("senderAddressLine2", e.target.value)}
                  placeholder="Address line 2"
                />
              </div>
              <div>
                <Label htmlFor="senderPhone" className="text-xs text-muted-foreground">Phone</Label>
                <Input
                  id="senderPhone"
                  value={data.senderPhone}
                  onChange={(e) => updateField("senderPhone", e.target.value)}
                  placeholder="Phone number"
                />
              </div>
              <div>
                <Label htmlFor="senderEmail" className="text-xs text-muted-foreground">Email</Label>
                <Input
                  id="senderEmail"
                  value={data.senderEmail}
                  onChange={(e) => updateField("senderEmail", e.target.value)}
                  placeholder="Email address"
                />
              </div>
              <div>
                <Label htmlFor="senderProviderNumber" className="text-xs text-muted-foreground">Provider Number</Label>
                <Input
                  id="senderProviderNumber"
                  value={data.senderProviderNumber}
                  onChange={(e) => updateField("senderProviderNumber", e.target.value)}
                  placeholder="Provider number"
                />
              </div>
            </div>
            }
          </section>

          <Separator />

          {/* Header Style */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenHeader(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Header Style</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => e.stopPropagation()}>
                  <Plus className="mr-1 h-3 w-3" />
                  <span className="text-xs">Add/Edit</span>
                </Button>
                {openHeader ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
            {openHeader && (
              <Select value={data.headerStyle} onValueChange={(val) => updateField("headerStyle", val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select header style" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="classic">Classic</SelectItem>
                  <SelectItem value="modern">Modern</SelectItem>
                  <SelectItem value="minimal">Minimal</SelectItem>
                </SelectContent>
              </Select>
            )}
          </section>

          <Separator />

          {/* Date */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenDate(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Date</Label>
              {openDate ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
            </button>
            {openDate && (
              <>
                <Input
                  type="date"
                  value={data.date.includes("-") ? data.date : ""}
                  onChange={(e) => {
                    const d = new Date(e.target.value)
                    updateField("date", d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" }))
                  }}
                />
                <p className="mt-1 text-xs text-muted-foreground">Formatted: {data.date}</p>
              </>
            )}
          </section>

          <Separator />

          {/* Recipient Information */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenRecipient(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Recipient Information</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => { e.stopPropagation(); setIsSearchOpen(true) }}>
                  <Search className="mr-1 h-3 w-3" />
                  <span className="text-xs">Search</span>
                </Button>
                {openRecipient ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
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
            </div>
            }
          </section>

          <Separator />

          {/* CC 2nd Recipient */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenCC2(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">CC 2nd Recipient</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => { e.stopPropagation(); setIsCC2SearchOpen(true) }}>
                  <Search className="mr-1 h-3 w-3" />
                  <span className="text-xs">Search</span>
                </Button>
                {openCC2 ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
            {openCC2 && <div className="flex flex-col gap-2 mt-2">
              <div>
                <Label className="text-xs text-muted-foreground">Select Recipient</Label>
                <Select onValueChange={selectCC2Recipient}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a recipient" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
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
                  value={data.cc2Salutation}
                  onValueChange={(val) => updateField("cc2Salutation", val === "None" ? "" : val)}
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
                <Label htmlFor="cc2FirstName" className="text-xs text-muted-foreground">First Name</Label>
                <Input
                  id="cc2FirstName"
                  value={data.cc2FirstName}
                  onChange={(e) => updateField("cc2FirstName", e.target.value)}
                  placeholder="First name"
                />
              </div>
              <div>
                <Label htmlFor="cc2LastName" className="text-xs text-muted-foreground">Last Name</Label>
                <Input
                  id="cc2LastName"
                  value={data.cc2LastName}
                  onChange={(e) => updateField("cc2LastName", e.target.value)}
                  placeholder="Last name"
                />
              </div>
              <div>
                <Label htmlFor="cc2Speciality" className="text-xs text-muted-foreground">Speciality / Profession</Label>
                <Input
                  id="cc2Speciality"
                  value={data.cc2Speciality}
                  onChange={(e) => updateField("cc2Speciality", e.target.value)}
                  placeholder="Speciality or profession"
                />
              </div>
              <div>
                <Label htmlFor="cc2ClinicName" className="text-xs text-muted-foreground">Clinic Name / Department Name</Label>
                <Input
                  id="cc2ClinicName"
                  value={data.cc2ClinicName}
                  onChange={(e) => updateField("cc2ClinicName", e.target.value)}
                  placeholder="Clinic name"
                />
              </div>
              <div>
                <Label htmlFor="cc2ClinicAddressLine1" className="text-xs text-muted-foreground">Clinic Address Line 1</Label>
                <Input
                  id="cc2ClinicAddressLine1"
                  value={data.cc2ClinicAddressLine1}
                  onChange={(e) => updateField("cc2ClinicAddressLine1", e.target.value)}
                  placeholder="Address line 1"
                />
              </div>
              <div>
                <Label htmlFor="cc2ClinicAddressLine2" className="text-xs text-muted-foreground">Clinic Address Line 2</Label>
                <Input
                  id="cc2ClinicAddressLine2"
                  value={data.cc2ClinicAddressLine2}
                  onChange={(e) => updateField("cc2ClinicAddressLine2", e.target.value)}
                  placeholder="Address line 2"
                />
              </div>
              <div>
                <Label htmlFor="cc2Phone" className="text-xs text-muted-foreground">Phone</Label>
                <Input
                  id="cc2Phone"
                  value={data.cc2Phone}
                  onChange={(e) => updateField("cc2Phone", e.target.value)}
                  placeholder="Phone number"
                />
              </div>
              <div>
                <Label htmlFor="cc2Email" className="text-xs text-muted-foreground">Email</Label>
                <Input
                  id="cc2Email"
                  value={data.cc2Email}
                  onChange={(e) => updateField("cc2Email", e.target.value)}
                  placeholder="Email address"
                />
              </div>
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
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenBody(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Body</Label>
              <div className="flex items-center gap-1">
                <Button variant={isDictatingBody ? "default" : "ghost"} size="sm"
                  className={`h-6 px-2 ${isDictatingBody ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}`}
                  onClick={e => { e.stopPropagation(); startBodyDictation() }}>
                  <Mic className="mr-1 h-3 w-3" />
                  <span className="text-xs">{isDictatingBody ? "Stop" : "Dictate"}</span>
                </Button>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-muted-foreground hover:text-destructive"
                  onClick={e => { e.stopPropagation(); handleClearBody() }} title="Clear body text">
                  <Trash2 className="mr-1 h-3 w-3" />
                  <span className="text-xs">Clear</span>
                </Button>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-primary"
                  onClick={e => { e.stopPropagation(); handlePolishBody() }}
                  disabled={isPolishing || !data.body.trim()} title="Polish with AI">
                  {isPolishing
                    ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" /><span className="text-xs">Polishing...</span></>
                    : <><Sparkles className="mr-1 h-3 w-3" /><span className="text-xs">Polish</span></>}
                </Button>
                {openBody ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
                  size="sm"
            {openBody && (
              <>
                <div className="relative mt-2">
                  <Textarea
                    value={data.body}
                    onChange={(e) => updateField("body", e.target.value)}
                    placeholder="Enter the letter body text here, or use dictation..."
                    rows={6}
                    className={isDictatingBody ? "border-destructive" : ""}
                  />
                  {isDictatingBody && interimText && (
                    <div className="absolute bottom-2 left-2 right-2 text-xs text-muted-foreground italic bg-background/80 px-1 rounded pointer-events-none">
                      {interimText}
                    </div>
                  )}
                  {isDictatingBody && (
                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
                      <span className="text-[10px] text-destructive">Listening...</span>
                    </div>
                  )}
                </div>
                {polishError && <p className="mt-1 text-xs text-destructive">{polishError}</p>}
              </>
            )}
          </section>

          <Separator />

          {/* Signature */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenSignature(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Signature</Label>
              <div className="flex items-center gap-1">
                <Button variant={signatureMode === "image" ? "default" : "ghost"} size="sm" className="h-6 px-2"
                  onClick={e => { e.stopPropagation(); setSignatureMode("image"); updateField("signatureImage", `${API_URL}/public/images/signature.jpg`) }}>
                  <ImagePlus className="mr-1 h-3 w-3" />
                  <span className="text-xs">Use Saved</span>
                </Button>
                <Button variant={signatureMode === "draw" ? "default" : "ghost"} size="sm" className="h-6 px-2"
                  onClick={e => { e.stopPropagation(); setSignatureMode("draw"); updateField("signatureImage", "") }}>
                  <Pencil className="mr-1 h-3 w-3" />
                  <span className="text-xs">Draw</span>
                </Button>
                {openSignature ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
            {openSignature && (
              <>
                {signatureMode === "image" ? (
                  <div className="rounded-md border border-border bg-background p-2 flex items-center justify-center mt-2" style={{ height: "80px" }}>
                    <img src={`${API_URL}/public/images/signature.jpg`} alt="Saved signature"
                      style={{ maxHeight: "70px", maxWidth: "100%", objectFit: "contain" }} />
                  </div>
                ) : (
                  <SignaturePad value={data.signatureImage} onChange={(dataUrl) => updateField("signatureImage", dataUrl)} />
                )}
                <div className="mt-1 flex justify-start">
                  <Button variant="ghost" size="sm" className="h-6 px-2" onClick={() => updateField("signatureImage", "")}>
                    <span className="text-xs">Clear Signature</span>
                  </Button>
                </div>
              </>
            )}
          </section>

          <Separator />

          {/* Footer Style */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenFooter(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Footer Style</Label>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="h-6 px-2" onClick={e => e.stopPropagation()}>
                  <Pencil className="mr-1 h-3 w-3" />
                  <span className="text-xs">Add/Edit</span>
                </Button>
                {openFooter ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
              </div>
            </button>
            {openFooter && (
              <Select value={data.footerStyle} onValueChange={(val) => updateField("footerStyle", val)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select footer style" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="compact">Compact</SelectItem>
                  <SelectItem value="detailed">Detailed</SelectItem>
                </SelectContent>
              </Select>
            )}
          </section>

          <Separator />

          {/* Screenshots */}
          <section>
            <button className="w-full flex items-center justify-between py-1" onClick={() => setOpenScreenshots(o => !o)}>
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider cursor-pointer">Screenshots</Label>
              {openScreenshots ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
            </button>
            {openScreenshots && <ScreenshotPanel onSelectionChange={handleScreenshotSelectionChange} />}
          </section>

        </div>
      </ScrollArea>
      <RecipientSearchDialog
        open={isSearchOpen}
        onOpenChange={setIsSearchOpen}
        onSelect={handleRecipientSelect}
      />
      <RecipientSearchDialog
        open={isCC2SearchOpen}
        onOpenChange={setIsCC2SearchOpen}
        onSelect={handleCC2Select}
      />

{/* Global Dictation Popup */}
{showDictationPopup && (
  <GlobalDictationPopup
    onClose={() => setShowDictationPopup(false)}
    onSave={(fields: ParsedFields, _rawText: string) => {
     console.log("Parsed fields from backend:", JSON.stringify(fields, null, 2))
      // ── Recipient ──
      setRecipientSearchInitial({
  firstName:  fields.recipientFirstName  || "",
  lastName:   fields.recipientLastName   || "",
  speciality: fields.recipientSpeciality || "",
  suburb:     fields.recipientSuburb     || "",
})
console.log("Recipient search initial:", {
  firstName:  fields.recipientFirstName,
  lastName:   fields.recipientLastName,
  speciality: fields.recipientSpeciality,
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
      firstName:    p?.first_name  || fields.senderFirstName  || data.senderFirstName,
      lastName:     p?.last_name   || fields.senderLastName   || data.senderLastName,
      speciality:   p?.speciality  || fields.senderSpeciality || data.senderSpeciality,
     
      suburb:       fields.senderSuburb,
    })
    setSenderSearchOpen(true)
  })
  .catch(() => {
    setSenderSearchInitial({
      firstName:    fields.senderFirstName  || data.senderFirstName,
      lastName:     fields.senderLastName   || data.senderLastName,
      speciality:   fields.senderSpeciality || data.senderSpeciality,

      suburb:       fields.senderSuburb,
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
