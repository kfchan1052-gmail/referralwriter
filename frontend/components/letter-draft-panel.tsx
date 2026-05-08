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

type FWord = { text: string; bold: boolean; italic: boolean; underline: boolean }

function parseBodyHTML(html: string): FWord[] {
  if (!html) return []
  if (typeof document === "undefined") return [{ text: html, bold: false, italic: false, underline: false }]
  const div = document.createElement("div")
  div.innerHTML = html
  const out: FWord[] = []
  const walk = (node: Node, b: boolean, i: boolean, u: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const t = node.textContent || ""
      if (t) out.push({ text: t, bold: b, italic: i, underline: u })
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement
      const tag = el.tagName.toLowerCase()
      if (tag === "br") { out.push({ text: "\n", bold: false, italic: false, underline: false }); return }
      const nb = b || tag === "b" || tag === "strong"
      const ni = i || tag === "i" || tag === "em"
      const nu = u || tag === "u"
      Array.from(node.childNodes).forEach(c => walk(c, nb, ni, nu))
      if (tag === "div" || tag === "p") out.push({ text: "\n", bold: false, italic: false, underline: false })
    }
  }
  Array.from(div.childNodes).forEach(n => walk(n, false, false, false))
  return out
}

function drawFormattedBodyLine(ctx: CanvasRenderingContext2D, line: FWord[], x: number, y: number) {
  let cx = x
  const fill = ctx.fillStyle as string
  for (const w of line) {
    ctx.font = `${w.italic ? "italic " : ""}${w.bold ? "700" : "500"} 11px Poppins`
    ctx.fillText(w.text, cx, y)
    const tw = ctx.measureText(w.text).width
    if (w.underline) {
      ctx.save()
      ctx.strokeStyle = fill
      ctx.lineWidth = 0.5
      ctx.beginPath()
      ctx.moveTo(cx, y + 2)
      ctx.lineTo(cx + tw, y + 2)
      ctx.stroke()
      ctx.restore()
    }
    cx += tw
  }
  ctx.font = "500 11px Poppins"
}
const A4_HEIGHT_PX = 842
const PADDING = 48
const LINE_HEIGHT = 16
const HEADER_HEIGHT = 110
const FOOTER_HEIGHT = 60

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!text) return []
  const words = text.split(" ")
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = candidate
    }
  }
  if (current) lines.push(current)
  return lines
}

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
  const [formattedBodyLines, setFormattedBodyLines] = useState<FWord[][]>([])
  const [fontsReady, setFontsReady] = useState(false)

  // Preload Poppins weights so canvas ctx.font resolves correctly
  useEffect(() => {
    Promise.all([
      document.fonts.load("500 11px Poppins"),
      document.fonts.load("700 11px Poppins"),
      document.fonts.load("italic 500 11px Poppins"),
      document.fonts.load("italic 700 11px Poppins"),
    ]).then(() => setFontsReady(true))
  }, [])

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

  const validCCs = useMemo(() => {
    const d = data as unknown as Record<string, string>
    return (["cc1", "cc2", "cc3", "cc4"] as const).filter(slot =>
      d[`${slot}Salutation`] && d[`${slot}FirstName`] && d[`${slot}LastName`] && d[`${slot}ClinicName`]
    ).map(slot => ({
      name: [d[`${slot}Salutation`], d[`${slot}FirstName`], d[`${slot}LastName`]].filter(Boolean).join(" "),
      clinic: d[`${slot}ClinicName`],
    }))
  }, [data.cc1Salutation, data.cc1FirstName, data.cc1LastName, data.cc1ClinicName,
      data.cc2Salutation, data.cc2FirstName, data.cc2LastName, data.cc2ClinicName,
      data.cc3Salutation, data.cc3FirstName, data.cc3LastName, data.cc3ClinicName,
      data.cc4Salutation, data.cc4FirstName, data.cc4LastName, data.cc4ClinicName])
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

    // Body — parse HTML into formatted word segments, word-wrap at ~80 chars
    const newFmtLines: FWord[][] = []
    if (data.body) {
      const segs = parseBodyHTML(data.body)
      let curLine: FWord[] = []
      let curLen = 0

      const flushLine = () => {
        newFmtLines.push([...curLine])
        allLines.push(`BODY:${newFmtLines.length - 1}`)
        curLine = []
        curLen = 0
      }

      for (const seg of segs) {
        if (seg.text === "\n") { flushLine(); continue }
        for (const w of seg.text.split(/(\s+)/).filter(s => s.length > 0)) {
          if (/^\s+$/.test(w)) continue
          if (curLen > 0 && curLen + 1 + w.length > 80) flushLine()
          const prefix = curLine.length > 0 ? " " : ""
          curLine.push({ text: prefix + w, bold: seg.bold, italic: seg.italic, underline: seg.underline })
          curLen += prefix.length + w.length
        }
      }
      if (curLine.length > 0) flushLine()
    }
    setFormattedBodyLines(newFmtLines)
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
  }, [data.recipientSalutation, data.recipientFirstName, data.recipientLastName, data.recipientClinicName, data.recipientClinicAddressLine1, data.recipientClinicAddressLine2, data.recipientEmail, data.date, data.patientName, data.patientDOB, data.patientAddressLine1, data.patientAddressLine2, data.patientPhone, data.body, data.signatureImage, data.senderPostNominals, data.senderProviderNumber, data.senderSpeciality, senderFullName])

  
  useEffect(() => {
    calculatePages()
  }, [calculatePages])
  
  // Render pages on canvas
  useEffect(() => {
    if (!fontsReady) return
    canvasRefs.current = canvasRefs.current.slice(0, pages.length)

    pages.forEach((pageLines, pageIndex) => {
      const canvas = canvasRefs.current[pageIndex]
      if (!canvas) return

      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const dpr = Math.max(window.devicePixelRatio || 1, 2)
      canvas.width = A4_WIDTH_PX * dpr
      canvas.height = A4_HEIGHT_PX * dpr
      ctx.scale(dpr, dpr)

      // Background
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, A4_WIDTH_PX, A4_HEIGHT_PX)

      // Header
      drawHeader(ctx)

      // CC block — top right, below header, page 1 only
      if (validCCs.length > 0 && pageIndex === 0) {
        const CC_FONT = 8
        const CC_LINE_H = 12
        const rightEdge = A4_WIDTH_PX - PADDING
        let ccY = HEADER_HEIGHT + PADDING

        // Measure where the name starts in "CC: {name}" so subsequent entries
        // can be left-aligned under the first name, not under "CC:"
        ctx.font = `700 ${CC_FONT}px Poppins`
        const firstLineWidth = ctx.measureText(`CC: ${validCCs[0].name}`).width
        const ccLabelWidth = ctx.measureText("CC: ").width
        const nameIndentX = rightEdge - firstLineWidth + ccLabelWidth

        ctx.fillStyle = "#1a2332"

        for (let i = 0; i < validCCs.length; i++) {
          const cc = validCCs[i]

          ctx.font = `700 ${CC_FONT}px Poppins`
          if (i === 0) {
            ctx.textAlign = "right"
            ctx.fillText(`CC: ${cc.name}`, rightEdge, ccY)
          } else {
            ctx.textAlign = "left"
            ctx.fillText(cc.name, nameIndentX, ccY)
          }
          ccY += CC_LINE_H

          ctx.font = `500 ${CC_FONT}px Poppins`
          ctx.textAlign = "left"
          ctx.fillText(cc.clinic, nameIndentX, ccY)
          ccY += CC_LINE_H
        }

        ctx.textAlign = "left"
      }

      // Content
      ctx.fillStyle = "#1a2332"
      ctx.font = "500 11px Poppins"

      let y = HEADER_HEIGHT + PADDING
      for (const line of pageLines) {
        // Bold sender name in signature, specialty in regular weight on same line
        if (line.startsWith("SIGNAME:")) {
          const content = line.slice(8)
          const bracketIndex = content.indexOf(" (")
          if (bracketIndex > -1) {
            const namePart = content.slice(0, bracketIndex)
            const specPart = content.slice(bracketIndex)
            ctx.font = "700 11px Poppins"
            ctx.fillText(namePart, PADDING, y)
            const nameWidth = ctx.measureText(namePart).width
            ctx.font = "500 11px Poppins"
            ctx.fillText(specPart, PADDING + nameWidth, y)
          } else {
            ctx.font = "700 11px Poppins"
            ctx.fillText(content, PADDING, y)
            ctx.font = "500 11px Poppins"
          }
        } else if (line === "SIGIMG:") {
          if (sigImageLoaded) {
            const sigHeight = 40
            const sigWidth = (sigImageLoaded.width / sigImageLoaded.height) * sigHeight
            ctx.drawImage(sigImageLoaded, PADDING, y - 8, sigWidth, sigHeight)
            y += 24
          }
        } else if (line.startsWith("CRED:")) {
          ctx.font = "700 11px Poppins"
          ctx.fillText(line.slice(5), PADDING, y)
          ctx.font = "500 11px Poppins"
        } else if (recipientFullName && line === recipientFullName) {
          ctx.font = "700 11px Poppins"
          ctx.fillText(line, PADDING, y)
          ctx.font = "500 11px Poppins"
        } else if (line.startsWith("CC:")) {
          ctx.font = "700 11px Poppins"
          ctx.fillText(line, PADDING, y)
          ctx.font = "500 11px Poppins"
        } else if (line.startsWith("RE:")) {
          ctx.font = "700 11px Poppins"
          ctx.fillText(line, PADDING, y)
          ctx.font = "500 11px Poppins"
        } else if (line.startsWith("Dear ")) {
          ctx.fillText(line, PADDING, y)
        } else if (line.startsWith("Yours Sincerely")) {
          ctx.fillText(line, PADDING, y)
        } else if (line.startsWith("BODY:")) {
          const fmtLine = formattedBodyLines[parseInt(line.slice(5))]
          if (fmtLine && fmtLine.length > 0) drawFormattedBodyLine(ctx, fmtLine, PADDING, y)
        } else {
          ctx.fillText(line, PADDING, y)
        }
        y += LINE_HEIGHT
      }

      // Footer
      drawFooter(ctx, pageIndex + 1, pages.length)
    })
  }, [pages, sigImageLoaded, validCCs, formattedBodyLines, fontsReady, data.footerStyle, data.senderClinicName, data.senderAddressLine1, data.senderAddressLine2, data.senderPhone, data.senderEmail, data.senderWebsite, senderFullName, recipientFullName, data.colorScheme])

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

    const col2X = Math.round(A4_WIDTH_PX * (2 / 3))  // hard boundary between columns
    const COL_GAP = 20                                 // gap inset from the boundary
    const col1TextMaxW = col2X - PADDING - COL_GAP    // col1 wraps within this width
    const col2TextX = col2X + COL_GAP                 // col2 text starts here
    const NAME_LINE_H = 16
    const DETAIL_LINE_H = 11

    ctx.fillStyle = scheme.text
    ctx.textAlign = "left"

    // ── Column 1 (left 2/3): practice name (wrapping) + address ───────
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, col2X, HEADER_HEIGHT)
    ctx.clip()

    ctx.font = "700 13px Poppins"
    const nameLines = wrapText(ctx, data.senderClinicName || "", col1TextMaxW)
    let col1Y = 32
    for (const line of nameLines) {
      ctx.fillText(line, PADDING, col1Y)
      col1Y += NAME_LINE_H
    }

    ctx.restore()

    // ── Column 2 (right 1/3): doctor + practice + address + contacts ──
    // Clipped to [col2X, A4_WIDTH_PX] so nothing bleeds left into col1.
    ctx.save()
    ctx.beginPath()
    ctx.rect(col2X, 0, A4_WIDTH_PX - col2X, HEADER_HEIGHT)
    ctx.clip()

    ctx.textAlign = "left"
    ctx.font = "700 9px Poppins"
    let col2Y = 22

    if (senderFullName) {
      ctx.fillText(senderFullName, col2TextX, col2Y)
      col2Y += DETAIL_LINE_H
    }

    ctx.font = "500 8px Poppins"
    if (data.senderClinicName) {
      const col2MaxW = A4_WIDTH_PX - col2TextX - PADDING
      const clinicLines = wrapText(ctx, data.senderClinicName, col2MaxW)
      for (const line of clinicLines) {
        ctx.fillText(line, col2TextX, col2Y)
        col2Y += DETAIL_LINE_H
      }
    }
    if (data.senderAddressLine1) {
      ctx.fillText(data.senderAddressLine1, col2TextX, col2Y)
      col2Y += DETAIL_LINE_H
    }
    if (data.senderAddressLine2) {
      ctx.fillText(data.senderAddressLine2, col2TextX, col2Y)
      col2Y += DETAIL_LINE_H
    }

    // Gap before contact details
    col2Y += 5

    const contacts = [data.senderEmail, data.senderPhone, data.senderWebsite].filter(Boolean) as string[]
    for (const line of contacts) {
      ctx.fillText(line, col2TextX, col2Y)
      col2Y += DETAIL_LINE_H
    }

    ctx.restore()
  }

  function drawFooter(ctx: CanvasRenderingContext2D, pageNum: number, totalPages: number) {
    const scheme = COLOR_SCHEMES[(data.colorScheme as ColorSchemeKey)] ?? COLOR_SCHEMES.green
    const footerY = A4_HEIGHT_PX - FOOTER_HEIGHT

    // Footer background (matches header colour)
    ctx.globalAlpha = 1
    ctx.fillStyle = scheme.background
    ctx.fillRect(0, footerY, A4_WIDTH_PX, FOOTER_HEIGHT)

    // Top accent border
    ctx.strokeStyle = scheme.accent
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(PADDING, footerY)
    ctx.lineTo(A4_WIDTH_PX - PADDING, footerY)
    ctx.stroke()

    // Footer text — always white so it reads against the coloured background
    ctx.globalAlpha = 1
    ctx.fillStyle = "#FFFFFF"
    ctx.font = "500 8px Poppins"

    if (data.footerStyle === "detailed") {
      ctx.textAlign = "left"

      
      
      const contactEmail = data.senderEmail || "contact@referralwriter.ai";
// First line (existing)
ctx.font = "11px Poppins";
ctx.fillStyle = "#ffffff";

ctx.textAlign = "left";

ctx.fillText(
  `${data.senderClinicName} | ${data.senderPhone} | ${contactEmail}`,
  PADDING,
  footerY + 20
);

// Page number (right aligned)
ctx.textAlign = "right";

ctx.fillText(
  `Page ${pageNum} of ${totalPages}`,
  A4_WIDTH_PX - PADDING,
  footerY + 20
);

// Second line (NEW)
ctx.textAlign = "left";

ctx.font = "10px Poppins";
ctx.fillStyle = "#ffffff";

ctx.fillText(
  `Generated via ReferralWriter AI | Contact: ${contactEmail}`,
  PADDING,
  footerY + 10
);
    } 
    
    else if (data.footerStyle === "compact") {
      ctx.textAlign = "center"
      ctx.fillText(`Page ${pageNum} of ${totalPages}`, A4_WIDTH_PX / 2, footerY + 20)
    } 
    
    else {
  const contactEmail =
    data.senderEmail || "contact@referralwriter.ai";

  // First line
  ctx.font = "11px Poppins";
  ctx.fillStyle = "#ffffff";

  ctx.textAlign = "left";

  ctx.fillText(
    `${data.senderClinicName}`,
    PADDING,
    footerY + 18
  );

  ctx.textAlign = "right";

  ctx.fillText(
    `Page ${pageNum} of ${totalPages}`,
    A4_WIDTH_PX - PADDING,
    footerY + 18
  );

  // Second line
  ctx.textAlign = "left";

  ctx.font = "500 9px Poppins";
  ctx.fillStyle = "rgba(255,255,255,0.85)";

  ctx.fillText(
    `Generated via ReferralWriter AI | Contact: ${contactEmail}`,
    PADDING,
    footerY + 32
  );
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
