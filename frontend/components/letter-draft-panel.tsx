"use client"

import { useLetterData } from "@/lib/letter-context"
import { COLOR_SCHEMES, type ColorSchemeKey } from "@/lib/color-schemes"
import { ScrollArea } from "@/components/ui/scroll-area"
import { useRef, useEffect, useState, useCallback, useMemo, forwardRef, useImperativeHandle } from "react"
import { ZoomIn, ZoomOut } from "lucide-react"
import { Button } from "@/components/ui/button"

// A4 dimensions in mm: 210 x 297
// Scale factor for rendering in pixels (at roughly 96 DPI this gives a nice preview)
const A4_WIDTH_PX = 595
const A4_HEIGHT_PX = 842
const PADDING = 48
const LINE_HEIGHT = 16
const HEADER_HEIGHT = 110
const FOOTER_HEIGHT = 60

export interface LetterDraftPanelRef {
  getPages: () => HTMLCanvasElement[]
}

export const LetterDraftPanel = forwardRef<LetterDraftPanelRef>(function LetterDraftPanel(_props, ref) {
  const { data, updateField } = useLetterData()
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRefs = useRef<HTMLCanvasElement[]>([])
  const [pages, setPages] = useState<string[][]>([])
  const [editingField, setEditingField] = useState<string | null>(null)
  const [editValue, setEditValue] = useState("")
  const [scale, setScale] = useState(1)
  const [zoomLevel, setZoomLevel] = useState(1)
  const baseScaleRef = useRef(1)
  const [sigImageLoaded, setSigImageLoaded] = useState<HTMLImageElement | null>(null)
  
  // Preload signature image - use ref to prevent re-loading same URL
  const sigImageSrcRef = useRef<string>("")
  useEffect(() => {
    if (!data.signatureImage) {
      setSigImageLoaded(null)
      sigImageSrcRef.current = ""
      return
    }
    if (data.signatureImage === sigImageSrcRef.current) return
    sigImageSrcRef.current = data.signatureImage
    const img = new window.Image()
    img.crossOrigin = "anonymous"
    img.onload = () => setSigImageLoaded(img)
    img.onerror = () => setSigImageLoaded(null)
    img.src = data.signatureImage
  }, [data.signatureImage])

  useImperativeHandle(ref, () => ({
    getPages: () => canvasRefs.current.filter(Boolean),
  }))



    // Calculate pages from content
  const senderFullName = useMemo(() =>
    [data.senderSalutation, data.senderFirstName, data.senderLastName].filter(Boolean).join(" "),
    [data.senderSalutation, data.senderFirstName, data.senderLastName])

  const recipientFullName = useMemo(() =>
    [data.recipientSalutation, data.recipientFirstName, data.recipientLastName].filter(Boolean).join(" "),
    [data.recipientSalutation, data.recipientFirstName, data.recipientLastName])
    const calculatePages = useCallback(() => {
      const allLines: string[] = []

    // Recipient info
    if (data.recipientFirstName || data.recipientLastName) {
      const salutation = data.recipientSalutation ? `${data.recipientSalutation} ` : ""
      allLines.push(`${salutation}${data.recipientFirstName} ${data.recipientLastName}`.trim())
    }
    if (data.recipientClinicName) allLines.push(data.recipientClinicName)
    if (data.recipientClinicAddressLine1) allLines.push(data.recipientClinicAddressLine1)
    if (data.recipientClinicAddressLine2) allLines.push(data.recipientClinicAddressLine2)
    if (data.recipientEmail) allLines.push(data.recipientEmail)
    if (data.recipientFirstName || data.recipientClinicName) allLines.push("")

    // CC Recipients (slots 1–4)
    const d = data as unknown as Record<string, string>
    for (const slot of ["cc1", "cc2", "cc3", "cc4"]) {
      if (d[`${slot}FirstName`] || d[`${slot}LastName`]) {
        const sal = d[`${slot}Salutation`] ? `${d[`${slot}Salutation`]} ` : ""
        allLines.push(`CC: ${sal}${d[`${slot}FirstName`]} ${d[`${slot}LastName`]}`.trim())
        if (d[`${slot}ClinicName`]) allLines.push(d[`${slot}ClinicName`])
        if (d[`${slot}ClinicAddressLine1`]) allLines.push(d[`${slot}ClinicAddressLine1`])
        if (d[`${slot}ClinicAddressLine2`]) allLines.push(d[`${slot}ClinicAddressLine2`])
        if (d[`${slot}Email`]) allLines.push(d[`${slot}Email`])
        allLines.push("")
      }
    }

    // Date
    allLines.push(data.date)
    allLines.push("")

    // RE: Patient details
    if (data.patientName) {
      let reLine = `RE: ${data.patientName}`
      if (data.patientDOB) reLine += `, DOB: ${data.patientDOB}`
      if (data.patientAddressLine1) reLine += `, ${data.patientAddressLine1}`
      if (data.patientAddressLine2) reLine += `, ${data.patientAddressLine2}`
      if (data.patientPhone) reLine += `, Ph: ${data.patientPhone}`
      allLines.push(reLine)
      allLines.push("")
    }

    // Greeting
    const recipientName = `${data.recipientFirstName} ${data.recipientLastName}`.trim()
    if (recipientName) {
      const greetSal = data.recipientSalutation ? `${data.recipientSalutation} ` : ""
      allLines.push(`Dear ${greetSal}${recipientName},`)
    } else if (data.body || data.patientName || senderFullName) {
  allLines.push("Dear Doctor,")
}
    allLines.push("")

    // Body - word wrap
    if (data.body) {
      const bodyParagraphs = data.body.split("\n")
      for (const para of bodyParagraphs) {
        if (para.trim() === "") {
          allLines.push("")
          continue
        }
        // Simple word wrapping at ~80 chars
        const words = para.split(" ")
        let currentLine = ""
        for (const word of words) {
          if ((currentLine + " " + word).length > 80) {
            allLines.push(currentLine.trim())
            currentLine = word
          } else {
            currentLine += " " + word
          }
        }
        if (currentLine.trim()) allLines.push(currentLine.trim())
      }
    }
    allLines.push("")

    // Signature

  if (data.body || data.patientName || senderFullName) {
  allLines.push("Yours Sincerely,")
}


    allLines.push("")
    if (data.signatureImage) {
      allLines.push("SIGIMG:")
      allLines.push("")
      allLines.push("")
    }
    if (senderFullName) {
      const specialitySuffix = data.senderSpeciality ? ` (${data.senderSpeciality})` : ""
      allLines.push(`SIGNAME:${senderFullName}${specialitySuffix}`)
    }
    if (data.senderPostNominals) allLines.push(`CRED:${data.senderPostNominals}`)
    if (data.senderProviderNumber) allLines.push(`Provider No.: ${data.senderProviderNumber}`)

    // Calculate how many lines fit per page
    const usableHeight = A4_HEIGHT_PX - HEADER_HEIGHT - FOOTER_HEIGHT - PADDING * 2
    const linesPerPage = Math.floor(usableHeight / LINE_HEIGHT)

    const pageArray: string[][] = []
    for (let i = 0; i < allLines.length; i += linesPerPage) {
      pageArray.push(allLines.slice(i, i + linesPerPage))
    }

    if (pageArray.length === 0) pageArray.push([])
    setPages(pageArray)
  }, [data.recipientSalutation, data.recipientFirstName, data.recipientLastName, data.recipientClinicName, data.recipientClinicAddressLine1, data.recipientClinicAddressLine2, data.recipientEmail, data.cc1Salutation, data.cc1FirstName, data.cc1LastName, data.cc1ClinicName, data.cc1ClinicAddressLine1, data.cc1ClinicAddressLine2, data.cc1Email, data.cc2Salutation, data.cc2FirstName, data.cc2LastName, data.cc2ClinicName, data.cc2ClinicAddressLine1, data.cc2ClinicAddressLine2, data.cc2Email, data.cc3Salutation, data.cc3FirstName, data.cc3LastName, data.cc3ClinicName, data.cc3ClinicAddressLine1, data.cc3ClinicAddressLine2, data.cc3Email, data.cc4Salutation, data.cc4FirstName, data.cc4LastName, data.cc4ClinicName, data.cc4ClinicAddressLine1, data.cc4ClinicAddressLine2, data.cc4Email, data.date, data.patientName, data.patientDOB, data.patientAddressLine1, data.patientAddressLine2, data.patientPhone, data.body, data.signatureImage, data.senderPostNominals, data.senderProviderNumber, data.senderSpeciality, senderFullName])

  
  useEffect(() => {
    calculatePages()
  }, [calculatePages])
  
  // Render pages on canvas
  useEffect(() => {
    canvasRefs.current = canvasRefs.current.slice(0, pages.length)

    pages.forEach((pageLines, pageIndex) => {
      const canvas = canvasRefs.current[pageIndex]
      if (!canvas) return

      const ctx = canvas.getContext("2d")
      if (!ctx) return

      canvas.width = A4_WIDTH_PX
      canvas.height = A4_HEIGHT_PX

      // Background
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, A4_WIDTH_PX, A4_HEIGHT_PX)

      // Header
      drawHeader(ctx)

      // Content
      ctx.fillStyle = "#1a2332"
      ctx.font = "11px 'Georgia', serif"

      let y = HEADER_HEIGHT + PADDING
      for (const line of pageLines) {
        // Bold sender name in signature, specialty in regular weight on same line
        if (line.startsWith("SIGNAME:")) {
          const content = line.slice(8)
          const bracketIndex = content.indexOf(" (")
          if (bracketIndex > -1) {
            const namePart = content.slice(0, bracketIndex)
            const specPart = content.slice(bracketIndex)
            ctx.font = "bold 11px 'Georgia', serif"
            ctx.fillText(namePart, PADDING, y)
            const nameWidth = ctx.measureText(namePart).width
            ctx.font = "11px 'Georgia', serif"
            ctx.fillText(specPart, PADDING + nameWidth, y)
          } else {
            ctx.font = "bold 11px 'Georgia', serif"
            ctx.fillText(content, PADDING, y)
            ctx.font = "11px 'Georgia', serif"
          }
        } else if (line === "SIGIMG:" && sigImageLoaded) {
          // Draw preloaded signature image
          const sigHeight = 40
          const sigWidth = (sigImageLoaded.width / sigImageLoaded.height) * sigHeight
          ctx.drawImage(sigImageLoaded, PADDING, y - 8, sigWidth, sigHeight)
          y += 24
        } else if (line.startsWith("CRED:")) {
          ctx.font = "bold 11px 'Georgia', serif"
          ctx.fillText(line.slice(5), PADDING, y)
          ctx.font = "11px 'Georgia', serif"
        } else if (recipientFullName && line === recipientFullName) {
          ctx.font = "bold 11px 'Georgia', serif"
          ctx.fillText(line, PADDING, y)
          ctx.font = "11px 'Georgia', serif"
        } else if (line.startsWith("CC:")) {
          ctx.font = "bold 11px 'Georgia', serif"
          ctx.fillText(line, PADDING, y)
          ctx.font = "11px 'Georgia', serif"
        } else if (line.startsWith("RE:")) {
          ctx.font = "bold 11px 'Georgia', serif"
          ctx.fillText(line, PADDING, y)
          ctx.font = "11px 'Georgia', serif"
        } else if (line.startsWith("Dear ")) {
          ctx.fillText(line, PADDING, y)
        } else if (line.startsWith("Yours Sincerely")) {
          ctx.fillText(line, PADDING, y)
        } else {
          ctx.fillText(line, PADDING, y)
        }
        y += LINE_HEIGHT
      }

      // Footer
      drawFooter(ctx, pageIndex + 1, pages.length)
    })
  }, [pages, sigImageLoaded, data.footerStyle, data.senderClinicName, data.senderAddressLine1, data.senderAddressLine2, data.senderPhone, data.senderEmail, recipientFullName, data.footerStyle, data.colorScheme])

  function drawHeader(ctx: CanvasRenderingContext2D) {
    const scheme = COLOR_SCHEMES[(data.colorScheme as ColorSchemeKey)] ?? COLOR_SCHEMES.green

    // Header background
    ctx.fillStyle = scheme.background
    ctx.fillRect(0, 0, A4_WIDTH_PX, HEADER_HEIGHT)

    // Bottom border
    ctx.strokeStyle = scheme.accent
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, HEADER_HEIGHT)
    ctx.lineTo(A4_WIDTH_PX, HEADER_HEIGHT)
    ctx.stroke()

    // Clinic name (left)
    ctx.fillStyle = scheme.text
    ctx.font = "bold 14px 'Georgia', serif"
    ctx.textAlign = "left"
    ctx.fillText(data.senderClinicName, PADDING, 35)

    // Sender details (right)
    ctx.fillStyle = scheme.text
    ctx.font = "9px 'Georgia', serif"
    ctx.textAlign = "right"
    ctx.fillText(senderFullName, A4_WIDTH_PX - PADDING, 30)
    ctx.fillText(data.senderClinicName, A4_WIDTH_PX - PADDING, 44)
    ctx.fillText(data.senderAddressLine1, A4_WIDTH_PX - PADDING, 58)
    ctx.fillText(data.senderAddressLine2, A4_WIDTH_PX - PADDING, 72)
    ctx.fillText(data.senderPhone, A4_WIDTH_PX - PADDING, 86)
    ctx.fillText(data.senderEmail, A4_WIDTH_PX - PADDING, 98)

    ctx.textAlign = "left"
  }

  function drawFooter(ctx: CanvasRenderingContext2D, pageNum: number, totalPages: number) {
    const scheme = COLOR_SCHEMES[(data.colorScheme as ColorSchemeKey)] ?? COLOR_SCHEMES.green
    const footerY = A4_HEIGHT_PX - FOOTER_HEIGHT

    // Top border
    ctx.strokeStyle = scheme.accent
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(PADDING, footerY)
    ctx.lineTo(A4_WIDTH_PX - PADDING, footerY)
    ctx.stroke()

    ctx.fillStyle = scheme.text
    ctx.font = "8px 'Georgia', serif"

    if (data.footerStyle === "detailed") {
      ctx.textAlign = "left"
      ctx.fillText(`${data.senderClinicName} | ${data.senderPhone} | ${data.senderEmail}`, PADDING, footerY + 20)
      ctx.textAlign = "right"
      ctx.fillText(`Page ${pageNum} of ${totalPages}`, A4_WIDTH_PX - PADDING, footerY + 20)
    } else if (data.footerStyle === "compact") {
      ctx.textAlign = "center"
      ctx.fillText(`Page ${pageNum} of ${totalPages}`, A4_WIDTH_PX / 2, footerY + 20)
    } else {
      ctx.textAlign = "left"
      ctx.fillText(data.senderClinicName, PADDING, footerY + 20)
      ctx.textAlign = "right"
      ctx.fillText(`Page ${pageNum} of ${totalPages}`, A4_WIDTH_PX - PADDING, footerY + 20)
    }

    ctx.textAlign = "left"
  }

  // Handle inline editing
  function handleDoubleClick(field: string, currentValue: string) {
    setEditingField(field)
    setEditValue(currentValue)
  }

  function handleEditComplete() {
    if (editingField && editingField in data) {
      updateField(editingField as keyof typeof data, editValue)
    }
    setEditingField(null)
    setEditValue("")
  }

  // Responsive scaling
  useEffect(() => {
    function handleResize() {
      if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth - 48
        const newBase = Math.min(containerWidth / A4_WIDTH_PX, 1)
        baseScaleRef.current = newBase
        setScale(newBase * zoomLevel)
      }
    }
    handleResize()
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [zoomLevel])

  function handleZoomIn() {
    setZoomLevel(prev => {
      const next = Math.min(prev + 0.1, 2.0)
      setScale(baseScaleRef.current * next)
      return next
    })
  }

  function handleZoomOut() {
    setZoomLevel(prev => {
      const next = Math.max(prev - 0.1, 0.3)
      setScale(baseScaleRef.current * next)
      return next
    })
  }

  return (
    <div
      id="letter-draft-panel"
      ref={containerRef}
      className="flex h-full flex-col bg-muted/50"
    >
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground uppercase tracking-wider">
          Letter Preview
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {pages.length} {pages.length === 1 ? "page" : "pages"}
          </span>
          <div className="flex items-center gap-1 border border-border rounded-md px-1">
            <Button variant="ghost" size="sm" onClick={handleZoomOut} className="h-6 w-6 p-0" title="Zoom out">
              <ZoomOut className="h-3 w-3" />
            </Button>
            <span className="text-xs text-muted-foreground w-10 text-center">
              {Math.round(zoomLevel * 100)}%
            </span>
            <Button variant="ghost" size="sm" onClick={handleZoomIn} className="h-6 w-6 p-0" title="Zoom in">
              <ZoomIn className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="flex flex-col items-center gap-6 p-6">
          {pages.map((pageLines, pageIndex) => (
            <div
              key={pageIndex}
              className="relative"
              style={{
                width: A4_WIDTH_PX * scale,
                height: A4_HEIGHT_PX * scale,
              }}
            >
              <canvas
                ref={(el) => {
                  if (el) canvasRefs.current[pageIndex] = el
                }}
                width={A4_WIDTH_PX}
                height={A4_HEIGHT_PX}
                className="rounded-sm shadow-lg"
                style={{
                  width: A4_WIDTH_PX * scale,
                  height: A4_HEIGHT_PX * scale,
                }}
                onDoubleClick={() => handleDoubleClick("body", data.body)}
              />

              {/* Editable overlay for body */}
              {editingField === "body" && pageIndex === 0 && (
                <div
                  className="absolute bg-card/95 border border-primary rounded-md p-2"
                  style={{
                    left: PADDING * scale,
                    top: (HEADER_HEIGHT + PADDING + LINE_HEIGHT * 8) * scale,
                    width: (A4_WIDTH_PX - PADDING * 2) * scale,
                    minHeight: 100 * scale,
                  }}
                >
                  <textarea
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={handleEditComplete}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") handleEditComplete()
                    }}
                    className="w-full h-full min-h-[80px] bg-transparent text-foreground text-xs border-none outline-none resize-none font-serif"
                    autoFocus
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
})
