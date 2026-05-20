"use client"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Download, Send } from "lucide-react"
import { useState, useEffect, useCallback, useRef, type RefObject } from "react"
import type { LetterDraftPanelRef } from "@/components/letter-draft-panel"
import type { EmailLetterPanelRef } from "@/components/email-letter-panel"
import { useLetterData } from "@/lib/letter-context"

interface ThumbnailsPanelProps {
  letterDraftRef: RefObject<LetterDraftPanelRef | null>
  emailPanelRef: RefObject<EmailLetterPanelRef | null>
}

export function ThumbnailsPanel({ letterDraftRef, emailPanelRef }: ThumbnailsPanelProps) {
  const { data } = useLetterData()
  const [thumbnails, setThumbnails] = useState<string[]>([])
  const [selectedPage, setSelectedPage] = useState(0)
  const [isExporting, setIsExporting] = useState(false)

  const updateThumbnails = useCallback(() => {
    if (!letterDraftRef.current) return
    const canvases = letterDraftRef.current.getPages()
    const newThumbnails: string[] = []
    for (const canvas of canvases) {
      try {
        newThumbnails.push(canvas.toDataURL("image/png", 0.5))
      } catch {
        // Canvas might be empty
      }
    }
    setThumbnails(newThumbnails)
  }, [letterDraftRef])


  // Update thumbnails when data changes
  const isMounted = useRef(false)

  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true
      return
    }
    const timer = setTimeout(updateThumbnails, 500)
    return () => clearTimeout(timer)
  }, [data.body, data.date, data.patientName, data.recipientFirstName,
      data.recipientLastName, data.senderFirstName, data.signatureImage,
      updateThumbnails])
  async function exportPDF() {
    if (!letterDraftRef.current) return
    setIsExporting(true)

    try {
      const canvases = letterDraftRef.current.getPages()
      if (canvases.length === 0) return

      // Use jspdf library dynamically
      const { default: jsPDF } = await import("jspdf")

      // A4 in mm: 210 x 297
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })

      for (let i = 0; i < canvases.length; i++) {
        if (i > 0) pdf.addPage()
        const imgData = canvases[i].toDataURL("image/png", 1.0)
        pdf.addImage(imgData, "PNG", 0, 0, 210, 297)
      }

      const ns = (s: string) => (s || "").replace(/\s+/g, "")
      const senderPart = ns((data.senderFirstName || "") + (data.senderLastName || ""))
      const recipientPart = ns((data.recipientFirstName || "") + (data.recipientLastName || ""))
      const ccParts = [
        ns((data.cc1FirstName || "") + (data.cc1LastName || "")),
        ns((data.cc2FirstName || "") + (data.cc2LastName || "")),
        ns((data.cc3FirstName || "") + (data.cc3LastName || "")),
        ns((data.cc4FirstName || "") + (data.cc4LastName || "")),
      ].filter(Boolean)
      const datePart = (() => {
        if (!data.date) return ""
        const d = new Date(data.date)
        if (isNaN(d.getTime())) return ""
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
      })()
      const filename = ["Referral", senderPart, recipientPart, ...ccParts, datePart].filter(Boolean).join("_") + ".pdf"
      pdf.save(filename)
    } catch (error) {
      console.error("Error exporting PDF:", error)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div id="letter-thumbnails" className="flex h-full flex-col border-l border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">Pages</h2>
        <span className="text-xs text-muted-foreground">
          {thumbnails.length} {thumbnails.length === 1 ? "page" : "pages"}
        </span>
      </div>

      <ScrollArea className="flex-1">
        <div className="flex flex-col items-center gap-3 p-4">
          {thumbnails.length === 0 ? (
            <div className="flex h-40 items-center justify-center">
              <p className="text-xs text-muted-foreground">No pages yet</p>
            </div>
          ) : (
            thumbnails.map((thumb, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setSelectedPage(index)}
                className={`relative w-full cursor-pointer overflow-hidden rounded-md border-2 transition-all ${
                  selectedPage === index
                    ? "border-primary shadow-md"
                    : "border-border hover:border-muted-foreground/50"
                }`}
              >
                <img
                  src={thumb || "/placeholder.svg"}
                  alt={`Page ${index + 1}`}
                  className="w-full"
                />
                <div className="absolute bottom-0 left-0 right-0 bg-foreground/60 py-0.5 text-center">
                  <span className="text-[10px] font-medium text-card">
                    Page {index + 1}
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>

      <div className="flex flex-col gap-2 border-t border-border p-2">
        <Button
          size="sm"
          onClick={exportPDF}
          disabled={isExporting || thumbnails.length === 0}
          className="w-full text-xs"
        >
          <Download className="mr-1 h-3 w-3 flex-shrink-0" />
          {isExporting ? "Exporting…" : "Export PDF"}
        </Button>
        <Button
          size="sm"
          className="w-full text-xs"
          variant="outline"
          onClick={() => emailPanelRef.current?.sendEmail()}
        >
          <Send className="mr-1 h-3 w-3 flex-shrink-0" />
          Send Email
        </Button>
      </div>
    </div>
  )
}
