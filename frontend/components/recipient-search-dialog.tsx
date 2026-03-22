"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Search, Loader2, User, MapPin, Phone, Mail, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const API_URL = "http://localhost:3003"
const DEBOUNCE_MS = 350

interface SearchResult {
  prac_id: number
  first_name: string
  last_name: string
  salutation: string
  speciality: string
  ahpra_no: string
  practice_id: number
  practice_name: string
  street_no: string
  street_name: string
  street_type: string
  suburb: string
  post_code: string
  phone_no: string
  practice_email: string
  practitioner_email: string
  practitioner_phone_no: string
  score: number
}

export interface RecipientSearchInitial {
  firstName?: string
  lastName?: string
  speciality?: string
  suburb?: string
  practiceName?: string
  practiceAddress?: string
  ahpraNo?: string
  email?: string
}

interface RecipientSearchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (result: SearchResult) => void
  initialValues?: RecipientSearchInitial  // pre-filled from dictation
}

export function RecipientSearchDialog({
  open,
  onOpenChange,
  onSelect,
  initialValues = {},
}: RecipientSearchDialogProps) {
  const [firstName, setFirstName]             = useState(initialValues.firstName       || "")
  const [lastName, setLastName]               = useState(initialValues.lastName        || "")
  const [speciality, setSpeciality]           = useState(initialValues.speciality      || "")
  const [suburb, setSuburb]                   = useState(initialValues.suburb          || "")
  const [practiceName, setPracticeName]       = useState(initialValues.practiceName    || "")
  const [practiceAddress, setPracticeAddress] = useState(initialValues.practiceAddress || "")
  const [ahpraNo, setAhpraNo]                 = useState(initialValues.ahpraNo         || "")
  const [email, setEmail]                     = useState(initialValues.email           || "")

  const [results, setResults]         = useState<SearchResult[]>([])
  const [loading, setLoading]         = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [usedParams, setUsedParams]   = useState<Record<string, string>>({})

  const debounceTimer = useRef<NodeJS.Timeout | null>(null)
  const abortRef      = useRef<AbortController | null>(null)

  const hasInput = firstName || lastName || speciality || suburb ||
                   practiceName || practiceAddress || ahpraNo || email

  // Re-populate fields whenever initialValues changes (new dictation result)
  useEffect(() => {
    if (open) {
      setFirstName(initialValues.firstName       || "")
      setLastName(initialValues.lastName         || "")
      setSpeciality(initialValues.speciality     || "")
      setSuburb(initialValues.suburb             || "")
      setPracticeName(initialValues.practiceName || "")
      setPracticeAddress(initialValues.practiceAddress || "")
      setAhpraNo(initialValues.ahpraNo           || "")
      setEmail(initialValues.email               || "")
    }
  }, [open, initialValues.firstName, initialValues.lastName, initialValues.speciality,
      initialValues.suburb, initialValues.practiceName, initialValues.practiceAddress,
      initialValues.ahpraNo, initialValues.email])

  const doSearch = useCallback(async (params: Record<string, string>) => {
    abortRef.current?.abort()
    abortRef.current = new AbortController()
    setLoading(true)
    try {
      const response = await fetch(`${API_URL}/api/search/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        signal: abortRef.current.signal,
        credentials: "include",
      })
      const data = await response.json()
      setResults(data.results || [])
      setUsedParams(data.usedParams || {})
      setHasSearched(true)
    } catch (err: any) {
      if (err.name !== "AbortError") {
        setResults([])
        setHasSearched(true)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  // Live search with debounce
  useEffect(() => {
    const params: Record<string, string> = {}
    if (firstName.trim())       params.first_name       = firstName.trim()
    if (lastName.trim())        params.last_name        = lastName.trim()
    if (speciality.trim())      params.speciality       = speciality.trim()
    if (suburb.trim())          params.suburb           = suburb.trim()
    if (practiceName.trim())    params.practice_name    = practiceName.trim()
    if (practiceAddress.trim()) params.practice_address = practiceAddress.trim()
    if (ahpraNo.trim())         params.ahpra_no         = ahpraNo.trim()
    if (email.trim())           params.email            = email.trim()

    if (Object.keys(params).length === 0) {
      setResults([])
      setHasSearched(false)
      setLoading(false)
      if (debounceTimer.current) clearTimeout(debounceTimer.current)
      return
    }

    if (debounceTimer.current) clearTimeout(debounceTimer.current)
    debounceTimer.current = setTimeout(() => doSearch(params), DEBOUNCE_MS)

    return () => { if (debounceTimer.current) clearTimeout(debounceTimer.current) }
  }, [firstName, lastName, speciality, suburb, practiceName,
      practiceAddress, ahpraNo, email, doSearch])

  function handleSelect(result: SearchResult) {
    onSelect(result)
    onOpenChange(false)
    resetForm()
  }

  function resetForm() {
    setFirstName("")
    setLastName("")
    setSpeciality("")
    setSuburb("")
    setPracticeName("")
    setPracticeAddress("")
    setAhpraNo("")
    setEmail("")
    setResults([])
    setHasSearched(false)
    setUsedParams({})
  }

  useEffect(() => {
    if (!open) resetForm()
  }, [open])

  const wasRelaxed = hasSearched && Object.keys(usedParams).length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col gap-3">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Search Recipient
          </DialogTitle>
        </DialogHeader>

        {/* Pre-fill notice — only shown when opened from dictation */}
        {(initialValues.firstName || initialValues.lastName ||
          initialValues.speciality || initialValues.suburb) && (
          <p className="text-xs text-muted-foreground bg-muted px-3 py-2 rounded">
            🎙 Fields pre-filled from your dictation — refine if needed, then select your match below.
          </p>
        )}

        {/* Search Fields */}
        <div className="grid grid-cols-2 gap-3">
          <div className="relative">
            <Label className="text-xs text-muted-foreground">First Name</Label>
            <Input
              placeholder="e.g. Peter"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              autoFocus
              className="mt-1 h-8 text-sm pr-7"
            />
            {firstName && (
              <button onClick={() => setFirstName("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="relative">
            <Label className="text-xs text-muted-foreground">Last Name</Label>
            <Input
              placeholder="e.g. Smith"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="mt-1 h-8 text-sm pr-7"
            />
            {lastName && (
              <button onClick={() => setLastName("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="relative">
            <Label className="text-xs text-muted-foreground">Speciality</Label>
            <Input
              placeholder="e.g. Cardiologist"
              value={speciality}
              onChange={(e) => setSpeciality(e.target.value)}
              className="mt-1 h-8 text-sm pr-7"
            />
            {speciality && (
              <button onClick={() => setSpeciality("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="relative">
            <Label className="text-xs text-muted-foreground">Suburb</Label>
            <Input
              placeholder="e.g. Melbourne"
              value={suburb}
              onChange={(e) => setSuburb(e.target.value)}
              className="mt-1 h-8 text-sm pr-7"
            />
            {suburb && (
              <button onClick={() => setSuburb("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="col-span-2 relative">
            <Label className="text-xs text-muted-foreground">Practice Name</Label>
            <Input
              placeholder="e.g. Heart Health Clinic"
              value={practiceName}
              onChange={(e) => setPracticeName(e.target.value)}
              className="mt-1 h-8 text-sm pr-7"
            />
            {practiceName && (
              <button onClick={() => setPracticeName("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="col-span-2 relative">
            <Label className="text-xs text-muted-foreground">Practice Address</Label>
            <Input
              placeholder="e.g. 123 Collins St, Melbourne"
              value={practiceAddress}
              onChange={(e) => setPracticeAddress(e.target.value)}
              className="mt-1 h-8 text-sm pr-7"
            />
            {practiceAddress && (
              <button onClick={() => setPracticeAddress("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="relative">
            <Label className="text-xs text-muted-foreground">AHPRA Number</Label>
            <Input
              placeholder="e.g. MED0001234567"
              value={ahpraNo}
              onChange={(e) => setAhpraNo(e.target.value)}
              className="mt-1 h-8 text-sm pr-7"
            />
            {ahpraNo && (
              <button onClick={() => setAhpraNo("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="relative">
            <Label className="text-xs text-muted-foreground">Email Address</Label>
            <Input
              placeholder="e.g. dr.smith@clinic.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-8 text-sm pr-7"
            />
            {email && (
              <button onClick={() => setEmail("")} className="absolute right-2 top-7 text-muted-foreground hover:text-foreground">
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Status bar */}
        <div className="flex items-center justify-between text-xs text-muted-foreground min-h-[20px]">
          {loading && (
            <span className="flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" /> Searching...
            </span>
          )}
          {!loading && hasSearched && (
            <span>{results.length} result{results.length !== 1 ? "s" : ""} found</span>
          )}
          {!loading && !hasSearched && !hasInput && (
            <span className="italic">Start typing to search...</span>
          )}
          {hasInput && (
            <button onClick={resetForm} className="ml-auto text-xs text-muted-foreground hover:text-destructive flex items-center gap-1">
              <X className="h-3 w-3" /> Clear all
            </button>
          )}
        </div>

        {/* Relaxed search notice */}
        {wasRelaxed && (
          <p className="text-xs text-muted-foreground bg-muted px-3 py-2 rounded">
            💡 No exact matches. Showing closest results using:{" "}
            <span className="font-medium">{Object.keys(usedParams).join(", ")}</span>
          </p>
        )}

        {/* Results */}
        <div className="flex-1 overflow-y-auto space-y-2 min-h-[120px]">
          {hasSearched && results.length === 0 && !loading && (
            <div className="text-center py-8 text-muted-foreground">
              <Search className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No results found. Try different search terms.</p>
            </div>
          )}
          {results.map((result, index) => (
            <div
              key={`${result.prac_id}-${result.practice_id}-${index}`}
              className="border border-border rounded-lg p-3 hover:border-primary hover:bg-accent/30 cursor-pointer transition-colors"
              onClick={() => handleSelect(result)}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <User className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                    <span className="font-semibold text-sm">
                      {result.salutation} {result.first_name} {result.last_name}
                    </span>
                    {result.speciality && (
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {result.speciality}
                      </span>
                    )}
                  </div>
                  {result.practice_name && (
                    <p className="text-xs text-foreground ml-5 mb-1">{result.practice_name}</p>
                  )}
                  {result.suburb && (
                    <div className="flex items-center gap-1 ml-5 mb-1">
                      <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <span className="text-xs text-muted-foreground">
                        {[result.street_no, result.street_name, result.street_type].filter(Boolean).join(" ")}
                        {result.suburb && `, ${result.suburb}`}
                        {result.post_code && ` ${result.post_code}`}
                      </span>
                    </div>
                  )}
                  <div className="flex gap-3 ml-5">
                    {result.practitioner_phone_no && (
                      <div className="flex items-center gap-1">
                        <Phone className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{result.practitioner_phone_no}</span>
                      </div>
                    )}
                    {result.practitioner_email && (
                      <div className="flex items-center gap-1">
                        <Mail className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">{result.practitioner_email}</span>
                      </div>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-shrink-0 text-xs h-7"
                  onClick={(e) => { e.stopPropagation(); handleSelect(result) }}
                >
                  Select
                </Button>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
