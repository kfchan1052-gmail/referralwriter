"use client"

import React, { useEffect, useState, useRef, forwardRef, useImperativeHandle } from "react"
import { useLetterData } from "@/lib/letter-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Mail, Paperclip, X, CheckCircle, AlertCircle, Loader2 } from "lucide-react"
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

  // Editable email fields — auto-populated from context, user can override
  const [to, setTo] = useState("")
  const [from, setFrom] = useState("")
  const [cc, setCC] = useState("")
  const [subject, setSubject] = useState("")

  // Sync TO from recipient email
  useEffect(() => {
    setTo(data.recipientEmail)
  }, [data.recipientEmail])

  // Sync FROM from sender email
  useEffect(() => {
    setFrom(data.senderEmail)
  }, [data.senderEmail])

  // Sync CC from sender email + all CC recipient emails
  useEffect(() => {
    setCC([data.senderEmail, data.cc1Email, data.cc2Email, data.cc3Email, data.cc4Email].filter(Boolean).join(", "))
  }, [data.senderEmail, data.cc1Email, data.cc2Email, data.cc3Email, data.cc4Email])

  // Sync SUBJECT from recipient, CC slots, patient, and date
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
    if (files) setAttachments((prev) => [...prev, ...Array.from(files)])
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleSendEmail() {
    if (!to) { setSendStatus("error"); setSendError("No recipient email address set."); return }
    setSendStatus("sending"); setSendError("")
    try {
      const screenshotAttachmentData = screenshotAttachments
        .filter(f => f.dataUrl)
        .map(f => ({ filename: f.name, content: f.dataUrl!.split(",")[1], encoding: "base64", contentType: f.mimeType || "image/png" }))
      const response = await fetch(`${API_URL}/api/email/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to,
          from,
          cc: cc || undefined,
          subject,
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

  return (
    <div className="border-t border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2">
        <Mail className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Email Letter</h2>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <div>
          <Label htmlFor="emailSubject" className="text-xs text-muted-foreground">Subject</Label>
          <Input
            id="emailSubject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-8 text-xs"
            placeholder="Subject"
          />
        </div>
        <div className="flex items-end gap-3">
          <div className="w-2/5">
            <Label htmlFor="emailTo" className="text-xs text-muted-foreground">To</Label>
            <Input
              id="emailTo"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-8 text-xs"
              placeholder="Recipient email"
            />
          </div>
          <div className="w-2/5">
            <Label htmlFor="emailFrom" className="text-xs text-muted-foreground">From</Label>
            <Input
              id="emailFrom"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-8 text-xs"
              placeholder="Sender email"
            />
          </div>
          <div className="flex-1">
            <Label htmlFor="emailCC" className="text-xs text-muted-foreground">CC</Label>
            <Input
              id="emailCC"
              value={cc}
              onChange={(e) => setCC(e.target.value)}
              className="h-8 text-xs"
              placeholder="CC emails (comma-separated)"
            />
          </div>
        </div>
        <div>
          <Label className="text-xs text-muted-foreground">Attachments</Label>
          <div className="mt-1 flex flex-col gap-1.5">
            <div className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs text-foreground">
              <Paperclip className="h-3 w-3 flex-shrink-0 text-primary" />
              <span className="truncate">{subject ? `${subject}.pdf` : "Letter.pdf"}</span>
            </div>
            {attachments.map((file, index) => (
              <div key={`${file.name}-${index}`} className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs text-foreground">
                <Paperclip className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
                <span className="truncate">{file.name}</span>
                <button type="button" onClick={() => removeAttachment(index)} className="ml-auto flex-shrink-0 rounded-sm hover:bg-destructive/20" aria-label={`Remove ${file.name}`}>
                  <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            ))}
            {screenshotAttachments.map((file) => (
              <div key={`screenshot-${file.name}`} className="flex items-center gap-1 rounded-md bg-primary/10 border border-primary/20 px-2 py-1 text-xs text-foreground">
                <Paperclip className="h-3 w-3 flex-shrink-0 text-primary" />
                <span className="truncate">{file.name}</span>
                <span className="ml-auto flex-shrink-0 text-primary/60 text-[10px]">screenshot</span>
              </div>
            ))}
            <input ref={fileInputRef} type="file" multiple className="hidden" onChange={handleFileChange} />
            <Button variant="outline" size="sm" onClick={handleAddAttachment} className="mt-0.5 h-7 w-fit bg-transparent text-xs">
              <Paperclip className="mr-1 h-3 w-3" />Add More Attachments
            </Button>
          </div>
        </div>
        {sendStatus === "success" && <p className="flex items-center gap-1 text-xs text-green-600 pt-1"><CheckCircle className="h-3 w-3" /> Email sent successfully!</p>}
        {sendStatus === "error" && <p className="flex items-center gap-1 text-xs text-red-500 pt-1"><AlertCircle className="h-3 w-3" /> {sendError}</p>}
      </div>
    </div>
  )
})
