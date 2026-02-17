"use client"

import React from "react"

import { useLetterData } from "@/lib/letter-context"
import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Mail, Paperclip, X } from "lucide-react"

export function EmailLetterPanel() {
  const { data } = useLetterData()
  const [attachments, setAttachments] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Build CC emails from sender + CC 2nd recipient
  const ccEmails = [data.senderEmail, data.cc2Email].filter(Boolean).join(", ")

  // Build auto-populated email subject
  const recipientName = [data.recipientSalutation, data.recipientFirstName, data.recipientLastName].filter(Boolean).join(" ")
  const hasCC2Recipient = !!(data.cc2FirstName || data.cc2LastName)
  const cc2Name = hasCC2Recipient
    ? [data.cc2Salutation, data.cc2FirstName, data.cc2LastName].filter(Boolean).join(" ")
    : ""
  const patientInfo = [data.patientName, data.patientDOB ? `DOB: ${data.patientDOB}` : ""].filter(Boolean).join(", ")

  // Format date as dd/mm/yyyy
  let formattedDate = ""
  if (data.date) {
    const parsed = new Date(data.date)
    if (!isNaN(parsed.getTime())) {
      const dd = String(parsed.getDate()).padStart(2, "0")
      const mm = String(parsed.getMonth() + 1).padStart(2, "0")
      const yyyy = parsed.getFullYear()
      formattedDate = `${dd}/${mm}/${yyyy}`
    } else {
      formattedDate = data.date
    }
  }

  const subjectParts: string[] = []
  if (recipientName) subjectParts.push(`ATTN: ${recipientName}`)
  if (cc2Name) subjectParts.push(`CC: ${cc2Name}`)
  if (patientInfo) subjectParts.push(`RE: ${patientInfo}`)
  if (formattedDate) subjectParts.push(`(Correspondence dated: ${formattedDate})`)
  const emailSubject = subjectParts.join(", ")

  function handleAddAttachment() {
    fileInputRef.current?.click()
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files
    if (files) {
      setAttachments((prev) => [...prev, ...Array.from(files)])
    }
    // Reset the input so the same file can be added again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <div className="border-t border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-4 py-2">
        <Mail className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Email Letter
        </h2>
      </div>

      <div className="flex flex-col gap-2 p-3">
        {/* Email Subject */}
        <div>
          <Label htmlFor="emailSubject" className="text-xs text-muted-foreground">
            Email Subject
          </Label>
          <Input
            id="emailSubject"
            value={emailSubject}
            readOnly
            className="h-8 bg-muted/50 text-xs text-foreground"
            placeholder="Subject will auto-populate as you fill in the letter"
          />
        </div>

        {/* To and CC inline */}
        <div className="flex items-end gap-3">
          <div className="w-2/5">
            <Label htmlFor="emailTo" className="text-xs text-muted-foreground">
              To (Recipient)
            </Label>
            <Input
              id="emailTo"
              value={data.recipientEmail}
              readOnly
              className="h-8 bg-muted/50 text-xs text-foreground"
              placeholder="No recipient email"
            />
          </div>
          <div className="flex-1">
            <Label htmlFor="emailCC" className="text-xs text-muted-foreground">
              CC (Sender & 2nd Recipient)
            </Label>
            <Input
              id="emailCC"
              value={ccEmails}
              readOnly
              className="h-8 bg-muted/50 text-xs text-foreground"
              placeholder="No CC emails"
            />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">
          replies to: {data.senderEmail || "—"}
        </p>

        {/* Attachments */}
        <div>
          <Label className="text-xs text-muted-foreground">Attachments</Label>
          <div className="mt-1 flex flex-col gap-1.5">
            {/* Auto-included PDF */}
            <div className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs text-foreground">
              <Paperclip className="h-3 w-3 flex-shrink-0 text-primary" />
              <span className="truncate">
                {emailSubject ? `${emailSubject}.pdf` : "Letter.pdf"}
              </span>
            </div>

            {/* Additional attachments */}
            {attachments.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-xs text-foreground"
              >
                <Paperclip className="h-3 w-3 flex-shrink-0 text-muted-foreground" />
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(index)}
                  className="ml-auto flex-shrink-0 rounded-sm hover:bg-destructive/20"
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                </button>
              </div>
            ))}

            {/* Add more button */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleAddAttachment}
              className="mt-0.5 h-7 w-fit bg-transparent text-xs"
            >
              <Paperclip className="mr-1 h-3 w-3" />
              Add More Attachments
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
