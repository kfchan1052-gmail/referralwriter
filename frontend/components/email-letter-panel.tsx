"use client"

import React, { useEffect, useState, useRef, forwardRef, useImperativeHandle } from "react"
import { useLetterData } from "@/lib/letter-context"
import { Paperclip, X, CheckCircle, AlertCircle } from "lucide-react"
import { API_URL } from "@/lib/config"
import type { ScreenshotFile } from "@/components/screenshot-panel"

export interface EmailLetterPanelRef {
  sendEmail: () => void
}

export const EmailLetterPanel = forwardRef<EmailLetterPanelRef, { screenshotAttachments?: ScreenshotFile[] }>(
  function EmailLetterPanel({ screenshotAttachments = [] }, ref) {
  const { data } = useLetterData()
  const [attachments, setAttachments] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "success" | "error">("idle")
  const [sendError, setSendError] = useState("")

  const [to, setTo] = useState("")
  const [from, setFrom] = useState("")
  const [cc, setCC] = useState("")
  const [subject, setSubject] = useState("")

  useEffect(() => { setTo(data.recipientEmail) }, [data.recipientEmail])
  useEffect(() => { setFrom(data.senderEmail) }, [data.senderEmail])

  useEffect(() => {
    setCC([data.cc1Email, data.cc2Email, data.cc3Email, data.cc4Email].filter(Boolean).join(", "))
  }, [data.cc1Email, data.cc2Email, data.cc3Email, data.cc4Email])

  useEffect(() => {
    const recipientName = [data.recipientSalutation, data.recipientFirstName, data.recipientLastName].filter(Boolean).join(" ")
    const attn = `ATTN: ${recipientName}`
    const ccSlots = [
      { sal: data.cc1Salutation, first: data.cc1FirstName, last: data.cc1LastName },
      { sal: data.cc2Salutation, first: data.cc2FirstName, last: data.cc2LastName },
      { sal: data.cc3Salutation, first: data.cc3FirstName, last: data.cc3LastName },
      { sal: data.cc4Salutation, first: data.cc4FirstName, last: data.cc4LastName },
    ].filter(s => s.first || s.last)
    let ccPart = ""
    if (ccSlots.length > 0) {
      const ccNames = ccSlots.map(s => [s.sal, s.first, s.last].filter(Boolean).join(" "))
      ccPart = `, CC: ${ccNames.join(", ")}`
    }
    let rePart = ""
    if (data.patientName) {
      rePart = ` - RE: ${data.patientName}`
      if (data.patientDOB) rePart += ` DOB ${data.patientDOB}`
      if (data.date) rePart += ` (Correspondence dated: ${data.date})`
    }
    setSubject(`${attn}${ccPart}${rePart}`)
  }, [
    data.recipientSalutation, data.recipientFirstName, data.recipientLastName,
    data.cc1Salutation, data.cc1FirstName, data.cc1LastName,
    data.cc2Salutation, data.cc2FirstName, data.cc2LastName,
    data.cc3Salutation, data.cc3FirstName, data.cc3LastName,
    data.cc4Salutation, data.cc4FirstName, data.cc4LastName,
    data.patientName, data.patientDOB, data.date,
  ])

  useImperativeHandle(ref, () => ({ sendEmail: handleSendEmail }))

  function handleAddAttachment() { fileInputRef.current?.click() }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (files) setAttachments(prev => [...prev, ...Array.from(files)])
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  function removeAttachment(index: number) {
    setAttachments(prev => prev.filter((_, i) => i !== index))
  }

  async function handleSendEmail() {
    if (!to) { setSendStatus("error"); setSendError("No recipient email address set."); return }
    setSendStatus("sending"); setSendError("")
    try {
      const screenshotAttachmentData = screenshotAttachments
        .filter(f => f.dataUrl)
        .map(f => ({ filename: f.name, content: f.dataUrl!.split(",")[1], encoding: "base64", contentType: f.mimeType || "image/png" }))
      const replyToName = [data.senderSalutation, data.senderFirstName, data.senderLastName].filter(Boolean).join(" ")
      const replyTo = from ? (replyToName ? `${replyToName} <${from}>` : from) : undefined
      const response = await fetch(`${API_URL}/api/email/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to, from, cc: cc || undefined, subject, reply_to: replyTo,
          html: [
            `<p>Dear ${data.recipientSalutation} ${data.recipientLastName},</p>`,
            `<p>Please find enclosed the referral letter for your patient <strong>${data.patientName}</strong>.</p>`,
            `<p>${data.body ? data.body.replace(/\n/g, "<br/>") : ""}</p>`,
            `<p>Yours sincerely,<br/><strong>${data.senderSalutation} ${data.senderFirstName} ${data.senderLastName}</strong><br/>${data.senderSpeciality}<br/>${data.senderClinicName}<br/>${data.senderPhone} | ${data.senderEmail}</p>`,
          ].join(""),
          screenshotAttachments: screenshotAttachmentData,
        }),
      })
      const result = await response.json()
      if (result.success) { setSendStatus("success"); setTimeout(() => setSendStatus("idle"), 4000) }
      else { setSendStatus("error"); setSendError(result.error || "Failed to send email.") }
    } catch { setSendStatus("error"); setSendError("Could not connect to backend. Is the server running?") }
  }

  const senderName = [data.senderSalutation, data.senderFirstName, data.senderLastName].filter(Boolean).join(" ")
  const fromDisplay = senderName && from ? `${senderName} <${from}>` : from || senderName || "—"
  const ns = (s: string) => (s || "").replace(/\s+/g, "")
  const _senderPart = ns((data.senderFirstName || "") + (data.senderLastName || ""))
  const _recipientPart = ns((data.recipientFirstName || "") + (data.recipientLastName || ""))
  const _ccParts = [
    ns((data.cc1FirstName || "") + (data.cc1LastName || "")),
    ns((data.cc2FirstName || "") + (data.cc2LastName || "")),
    ns((data.cc3FirstName || "") + (data.cc3LastName || "")),
    ns((data.cc4FirstName || "") + (data.cc4LastName || "")),
  ].filter(Boolean)
  const _datePart = (() => {
    if (!data.date) return ""
    const _d = new Date(data.date)
    if (isNaN(_d.getTime())) return ""
    return `${_d.getFullYear()}-${String(_d.getMonth() + 1).padStart(2, "0")}-${String(_d.getDate()).padStart(2, "0")}`
  })()
  const letterFilename = ["Referral", _senderPart, _recipientPart, ..._ccParts, _datePart].filter(Boolean).join("_") + ".pdf"
  const d = new Date()
  const todayStamp = `${String(d.getDate()).padStart(2, "0")} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getMonth()]} ${d.getFullYear()}`

  return (
    <div className="bg-card text-xs divide-y divide-border/50">

      {/* From — read-only display */}
      <div className="flex items-center px-4 py-2 gap-3">
        <span className="w-10 flex-shrink-0 text-muted-foreground">From</span>
        <span className="truncate text-foreground/80">{fromDisplay}</span>
      </div>

      {/* To */}
      <div className="flex items-center px-4 py-1.5 gap-3">
        <span className="w-10 flex-shrink-0 text-muted-foreground">To</span>
        <input
          value={to}
          onChange={e => setTo(e.target.value)}
          className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground/40 text-foreground py-0.5"
          placeholder="Add recipient"
        />
      </div>

      {/* Cc */}
      <div className="flex items-center px-4 py-1.5 gap-3">
        <span className="w-10 flex-shrink-0 text-muted-foreground">Cc</span>
        <input
          value={cc}
          onChange={e => setCC(e.target.value)}
          className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground/40 text-foreground py-0.5"
          placeholder="Add Cc"
        />
      </div>

      {/* Subject */}
      <div className="flex items-center px-4 py-1.5 gap-3">
        <span className="w-10 flex-shrink-0 text-muted-foreground">Subject</span>
        <input
          value={subject}
          onChange={e => setSubject(e.target.value)}
          className="flex-1 bg-transparent outline-none placeholder:text-muted-foreground/40 text-foreground py-0.5"
          placeholder="Subject"
        />
      </div>

      {/* Attachments */}
      <div className="px-4 pt-2 pb-3 flex flex-col gap-1">
        {/* Letter PDF — always present */}
        <div className="flex items-center gap-1.5 text-foreground/70">
          <Paperclip className="h-3 w-3 flex-shrink-0 text-primary" />
          <span className="truncate">{letterFilename}</span>
          <span className="text-[10px] text-muted-foreground flex-shrink-0">{todayStamp}</span>
        </div>

        {attachments.map((file, index) => (
          <div key={`${file.name}-${index}`} className="flex items-center gap-1.5 text-foreground/70">
            <Paperclip className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
            <span className="truncate">{file.name}</span>
            <button
              type="button"
              onClick={() => removeAttachment(index)}
              className="ml-auto flex-shrink-0 hover:text-destructive"
              aria-label={`Remove ${file.name}`}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}

        {screenshotAttachments.map(file => (
          <div key={`screenshot-${file.name}`} className="flex items-center gap-1.5 text-foreground/70">
            <Paperclip className="h-3 w-3 flex-shrink-0 text-primary" />
            <span className="truncate">{file.name}</span>
            <span className="ml-auto flex-shrink-0 text-primary/50 text-[10px]">screenshot</span>
          </div>
        ))}

        <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileChange} />
        <button
          type="button"
          onClick={handleAddAttachment}
          className="mt-0.5 w-fit text-muted-foreground hover:text-foreground transition-colors"
        >
          + Add attachment
        </button>
      </div>

      {/* Status */}
      {sendStatus === "success" && (
        <div className="flex items-center gap-1.5 px-4 py-2 text-green-600">
          <CheckCircle className="h-3 w-3" /> Email sent successfully!
        </div>
      )}
      {sendStatus === "error" && (
        <div className="flex items-center gap-1.5 px-4 py-2 text-red-500">
          <AlertCircle className="h-3 w-3" /> {sendError}
        </div>
      )}
    </div>
  )
})
