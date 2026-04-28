import { API_URL } from "@/lib/config"
import { fetchWithAuth } from "@/lib/api"

// ── Shared type for a location preset returned by the backend ─────────────────
export interface LocationPreset {
  prac_id: number
  practice_id: number
  preset_name: string | null
  is_default: boolean
  is_searchable: boolean
  firebase_uid: string | null
  practitioner_email: string | null
  practitioner_phone_no: string | null
  practice_name: string | null
  phone_no: string | null
  practice_email: string | null
  fax: string | null
  unit_level: string | null
  street_no: string | null
  street_name: string | null
  street_type: string | null
  suburb: string | null
  state: string | null
  post_code: string | null
  address_line1: string | null
  address_line2: string | null
  website: string | null
  colour_scheme: string | null
}

// ── Human-readable address from a preset ─────────────────────────────────────
export function presetAddress(p: LocationPreset): string {
  const line1 =
    p.address_line1 ||
    [p.unit_level, p.street_no, p.street_name, p.street_type].filter(Boolean).join(" ")
  const line2 =
    p.address_line2 ||
    [p.suburb, p.state, p.post_code].filter(Boolean).join(" ")
  return [line1, line2].filter(Boolean).join(", ")
}

// ── Display label (preset_name + practice_name) ───────────────────────────────
export function presetLabel(p: LocationPreset): string {
  if (p.preset_name && p.practice_name && p.preset_name !== p.practice_name) {
    return `${p.preset_name} — ${p.practice_name}`
  }
  return p.preset_name || p.practice_name || `Location ${p.practice_id}`
}

// ── Fetch all presets for the logged-in user ──────────────────────────────────
export async function fetchPresets(): Promise<LocationPreset[]> {
  const res = await fetchWithAuth(`${API_URL}/api/firebase-auth/locations`)
  const data = await res.json()
  return data.success ? data.presets : []
}
