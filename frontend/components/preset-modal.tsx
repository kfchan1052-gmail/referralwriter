"use client"

import { useState, useEffect, useRef } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Checkbox } from "@/components/ui/checkbox"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { fetchWithAuth } from "@/lib/api"
import { type LocationPreset } from "@/lib/presets"
import { API_URL } from "@/lib/config"
import { COLOR_SCHEMES, type ColorSchemeKey } from "@/lib/color-schemes"

const SCHEME_LABELS: Record<ColorSchemeKey, string> = {
  pink:     "Pink & White",
  navy:     "Navy Blue & Soft White",
  charcoal: "Charcoal & Mint",
  teal:     "Teal & White",
  green:    "Forest Green & Warm White",
  purple:   "Midnight Purple & Blush",
}

interface PresetModalProps {
  open: boolean
  onClose: () => void
  onSuccess: (preset: LocationPreset) => void
  /** Pass an existing preset to edit; null / undefined for create */
  preset?: LocationPreset | null
}

export function PresetModal({ open, onClose, onSuccess, preset }: PresetModalProps) {
  const isEdit = !!preset

  // ── Form state ──────────────────────────────────────────────────────────────
  const [practiceName, setPracticeName]   = useState("")
  const [addressLine1, setAddressLine1]   = useState("")
  const [addressLine2, setAddressLine2]   = useState("")
  const [suburb, setSuburb]               = useState("")
  const [state, setState]                 = useState("")
  const [postCode, setPostCode]           = useState("")
  const [phone, setPhone]                 = useState("")
  const [fax, setFax]                     = useState("")
  const [email, setEmail]                 = useState("")
  const [website, setWebsite]             = useState("")
  const [colourScheme, setColourScheme]   = useState<ColorSchemeKey>("pink")
  const [isDefault, setIsDefault]         = useState(false)
  const [isSearchable, setIsSearchable]   = useState(false)

  // ── Status ──────────────────────────────────────────────────────────────────
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState("")

  // ── Address autocomplete ─────────────────────────────────────────────────────
  const addr1Ref = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    let ac: any = null
    const timer = setTimeout(() => {
      const input = addr1Ref.current
      const google = (window as any).google
      if (!input || !google?.maps?.places) return
      ac = new google.maps.places.Autocomplete(input, {
        types: ["address"],
        componentRestrictions: { country: "au" },
        fields: ["address_components"],
      })
      ac.addListener("place_changed", () => {
        const place = ac.getPlace()
        if (!place?.address_components) return
        let streetNumber = "", route = "", newSuburb = "", newState = "", newPostcode = ""
        for (const c of place.address_components as Array<{ long_name: string; short_name: string; types: string[] }>) {
          if (c.types.includes("street_number")) streetNumber = c.long_name
          else if (c.types.includes("route")) route = c.long_name
          else if (c.types.includes("locality")) newSuburb = c.long_name
          else if (c.types.includes("administrative_area_level_1")) newState = c.short_name
          else if (c.types.includes("postal_code")) newPostcode = c.long_name
        }
        const line1 = [streetNumber, route].filter(Boolean).join(" ")
        if (line1) setAddressLine1(line1)
        if (newSuburb) setSuburb(newSuburb)
        if (newState) setState(newState)
        if (newPostcode) setPostCode(newPostcode)
      })
    }, 150)
    return () => {
      clearTimeout(timer)
      if (ac) (window as any).google?.maps?.event?.clearInstanceListeners(ac)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Populate when editing ───────────────────────────────────────────────────
  useEffect(() => {
    if (preset) {
      setPracticeName(preset.practice_name || "")
      setAddressLine1(preset.address_line1 || "")
      setAddressLine2(preset.address_line2 || "")
      setSuburb(preset.suburb            || "")
      setState(preset.state              || "")
      setPostCode(preset.post_code       || "")
      setPhone(preset.phone_no           || preset.practitioner_phone_no || "")
      setFax(preset.fax                  || "")
      setEmail(preset.practice_email     || preset.practitioner_email   || "")
      setWebsite(preset.website          || "")
      setColourScheme((preset.colour_scheme as ColorSchemeKey) || "pink")
      setIsDefault(preset.is_default)
      setIsSearchable(preset.is_searchable)
    } else {
      setPracticeName(""); setAddressLine1(""); setAddressLine2("")
      setSuburb(""); setState(""); setPostCode(""); setPhone(""); setFax("")
      setEmail(""); setWebsite(""); setColourScheme("pink")
      setIsDefault(false); setIsSearchable(false)
    }
    setError("")
  }, [preset, open])

  async function handleSave() {
    if (!practiceName.trim()) { setError("Practice name is required."); return }

    setSaving(true); setError("")
    try {
      const body = {
        practice_name: practiceName.trim(),
        address_line1: addressLine1 || null,
        address_line2: addressLine2 || null,
        suburb: suburb || null,
        state: state || null,
        post_code: postCode || null,
        phone_no: phone || null,
        fax: fax || null,
        practice_email: email || null,
        website: website || null,
        colour_scheme: colourScheme,
        is_default: isDefault,
        is_searchable: isSearchable,
      }

      let res: Response
      if (isEdit && preset) {
        res = await fetchWithAuth(
          `${API_URL}/api/firebase-auth/locations/${preset.practice_id}`,
          { method: "PUT", body: JSON.stringify(body) }
        )
      } else {
        res = await fetchWithAuth(
          `${API_URL}/api/firebase-auth/locations`,
          { method: "POST", body: JSON.stringify(body) }
        )
      }

      const data = await res.json()
      if (!data.success) { setError(data.error || "Failed to save."); return }

      onSuccess(data.preset)
      onClose()
    } catch {
      setError("Could not connect to server.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose() }}>
      <DialogContent
        className="max-w-lg max-h-[90vh] overflow-y-auto"
        onPointerDownOutside={e => { if ((e.target as Element)?.closest?.(".pac-container")) e.preventDefault() }}
        onInteractOutside={e => { if ((e.target as Element)?.closest?.(".pac-container")) e.preventDefault() }}
      >
        <DialogHeader>
          <DialogTitle className="text-base">
            {isEdit ? "Edit Practice Location" : "Add Practice Location"}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2">
          {/* Practice details */}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pm-practice-name" className="text-xs">
              Practice Name <span className="text-red-400">*</span>
            </Label>
            <Input id="pm-practice-name" value={practiceName} onChange={e => setPracticeName(e.target.value)}
              placeholder="Practice or clinic name" />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pm-addr1" className="text-xs">Address Line 1</Label>
            <Input id="pm-addr1" ref={addr1Ref} value={addressLine1} onChange={e => setAddressLine1(e.target.value)}
              placeholder="Street address" autoComplete="off" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pm-addr2" className="text-xs">Address Line 2</Label>
            <Input id="pm-addr2" value={addressLine2} onChange={e => setAddressLine2(e.target.value)}
              placeholder="e.g. Suburb, State, Postcode" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pm-suburb" className="text-xs">Suburb</Label>
              <Input id="pm-suburb" value={suburb} onChange={e => setSuburb(e.target.value)} placeholder="Suburb" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pm-state" className="text-xs">State</Label>
              <Input id="pm-state" value={state} onChange={e => setState(e.target.value)} placeholder="SA" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pm-post" className="text-xs">Postcode</Label>
              <Input id="pm-post" value={postCode} onChange={e => setPostCode(e.target.value)} placeholder="5000" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pm-phone" className="text-xs">Phone</Label>
              <Input id="pm-phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(08) 1234 5678" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pm-fax" className="text-xs">Fax</Label>
              <Input id="pm-fax" value={fax} onChange={e => setFax(e.target.value)} placeholder="Fax number" />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pm-email" className="text-xs">Email</Label>
            <Input id="pm-email" type="email" value={email} onChange={e => setEmail(e.target.value)}
              placeholder="practice@email.com" />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pm-website" className="text-xs">Website</Label>
            <Input id="pm-website" value={website} onChange={e => setWebsite(e.target.value)}
              placeholder="https://www.yourclinic.com.au" />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">Header / Footer Colour Scheme</Label>
            <Select value={colourScheme} onValueChange={v => setColourScheme(v as ColorSchemeKey)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.entries(COLOR_SCHEMES) as [ColorSchemeKey, typeof COLOR_SCHEMES[ColorSchemeKey]][]).map(([key, scheme]) => (
                  <SelectItem key={key} value={key}>
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block w-3 h-3 rounded-sm flex-shrink-0"
                        style={{ backgroundColor: scheme.background, border: `1px solid ${scheme.accent}` }}
                      />
                      <span>{SCHEME_LABELS[key]}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Separator />

          {/* Options */}
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium">Set as Default</span>
              <span className="text-[11px] text-muted-foreground">Pre-selected in the control panel</span>
            </div>
            <Checkbox
              checked={isDefault}
              onCheckedChange={v => setIsDefault(!!v)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium">Make Searchable</span>
              <span className="text-[11px] text-muted-foreground">
                Allow other ReferralWriter users to find and address referral letters to you at this location
              </span>
            </div>
            <Switch
              checked={isSearchable}
              onCheckedChange={setIsSearchable}
            />
          </div>

          {error && (
            <p className="text-xs text-red-500">{error}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : isEdit ? "Save Changes" : "Add Location"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
