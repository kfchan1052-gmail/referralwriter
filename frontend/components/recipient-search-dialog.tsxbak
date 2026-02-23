"use client"

import { useState } from "react"
import { Search, Loader2, User, MapPin, Phone, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

const API_URL = "http://localhost:3003"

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

interface RecipientSearchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (result: SearchResult) => void
}

export function RecipientSearchDialog({
  open,
  onOpenChange,
  onSelect,
}: RecipientSearchDialogProps) {
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [speciality, setSpeciality] = useState("")
  const [suburb, setSuburb] = useState("")
  const [practiceName, setPracticeName] = useState("")
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [usedParams, setUsedParams] = useState<Record<string, string>>({})

  async function handleSearch() {
    // Build params — only include non-empty fields
    const params: Record<string, string> = {}
    if (firstName.trim())    params.first_name    = firstName.trim()
    if (lastName.trim())     params.last_name     = lastName.trim()
    if (speciality.trim())   params.speciality    = speciality.trim()
    if (suburb.trim())       params.suburb        = suburb.trim()
    if (practiceName.trim()) params.practice_name = practiceName.trim()

    if (Object.keys(params).length === 0) return

    setLoading(true)
    setSearched(false)

    try {
      const response = await fetch(`${API_URL}/api/search/recommend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      })
      const data = await response.json()
      setResults(data.results || [])
      setUsedParams(data.usedParams || {})
    } catch (error) {
      console.error("Search failed:", error)
      setResults([])
    } finally {
      setLoading(false)
      setSearched(true)
    }
  }

  function handleSelect(result: SearchResult) {
    onSelect(result)
    onOpenChange(false)
    // Reset form
    setFirstName("")
    setLastName("")
    setSpeciality("")
    setSuburb("")
    setPracticeName("")
    setResults([])
    setSearched(false)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") handleSearch()
  }

  // Check if search was relaxed (some params were dropped)
  const wasRelaxed = searched && Object.keys(usedParams).length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Search Recipient
          </DialogTitle>
        </DialogHeader>

        {/* Search Fields */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">First Name</Label>
            <Input
              placeholder="e.g. Peter"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Last Name</Label>
            <Input
              placeholder="e.g. Smith"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Speciality</Label>
            <Input
              placeholder="e.g. Cardiologist"
              value={speciality}
              onChange={(e) => setSpeciality(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">Suburb</Label>
            <Input
              placeholder="e.g. Melbourne"
              value={suburb}
              onChange={(e) => setSuburb(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
          <div className="col-span-2">
            <Label className="text-xs text-muted-foreground">Practice Name</Label>
            <Input
              placeholder="e.g. Heart Health Clinic"
              value={practiceName}
              onChange={(e) => setPracticeName(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
        </div>

        <Button onClick={handleSearch} disabled={loading} className="w-full">
          {loading ? (
            <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Searching...</>
          ) : (
            <><Search className="mr-2 h-4 w-4" /> Search Database</>
          )}
        </Button>

        {/* Relaxed search notice */}
        {wasRelaxed && Object.keys(usedParams).length > 0 && (
          <p className="text-xs text-muted-foreground bg-muted px-3 py-2 rounded">
            💡 No exact matches found. Showing closest results using:{" "}
            <span className="font-medium">
              {Object.keys(usedParams).join(", ")}
            </span>
          </p>
        )}

        {/* Results */}
        <div className="flex-1 overflow-y-auto space-y-2 min-h-[100px]">
          {searched && results.length === 0 && (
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
                  {/* Name & Speciality */}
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

                  {/* Practice */}
                  {result.practice_name && (
                    <p className="text-xs text-foreground ml-5 mb-1">
                      {result.practice_name}
                    </p>
                  )}

                  {/* Address */}
                  {result.suburb && (
                    <div className="flex items-center gap-1 ml-5 mb-1">
                      <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <span className="text-xs text-muted-foreground">
                        {[result.street_no, result.street_name, result.street_type]
                          .filter(Boolean).join(" ")}
                        {result.suburb && `, ${result.suburb}`}
                        {result.post_code && ` ${result.post_code}`}
                      </span>
                    </div>
                  )}

                  {/* Contact */}
                  <div className="flex gap-3 ml-5">
                    {result.practitioner_phone_no && (
                      <div className="flex items-center gap-1">
                        <Phone className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          {result.practitioner_phone_no}
                        </span>
                      </div>
                    )}
                    {result.practitioner_email && (
                      <div className="flex items-center gap-1">
                        <Mail className="h-3 w-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                          {result.practitioner_email}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  className="flex-shrink-0 text-xs h-7"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleSelect(result)
                  }}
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
