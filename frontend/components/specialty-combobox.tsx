"use client"

import * as React from "react"
import { Check, ChevronDown, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"

type SpecialtyEntry = { name: string; synonyms: string[] }
type SpecialtyGroup = { group: string; items: SpecialtyEntry[] }

const specialtyGroups: SpecialtyGroup[] = [
  {
    group: "",
    items: [
      { name: "Cardiology",           synonyms: ["Cardiologist", "Cardiology"] },
      { name: "Dermatology",          synonyms: ["Dermatologist", "Dermatology"] },
      { name: "Endodontics",          synonyms: ["Endodontist", "Endodontics"] },
      { name: "General Dentistry",    synonyms: ["Dentist", "Dentistry", "Dental", "Dentist / Medical Doctor", "General Dentistry"] },
      { name: "General Practice",     synonyms: ["General Practitioner", "GP", "General Practice"] },
      { name: "Neurology",            synonyms: ["Neurologist", "Neurology"] },
      { name: "Oncology",             synonyms: ["Oncologist", "Oncology"] },
      { name: "Ophthalmology",        synonyms: ["Ophthalmologist", "Ophthalmology"] },
      { name: "Optometry",            synonyms: ["Optometrist", "Optometry"] },
      { name: "Oral Surgery",         synonyms: ["Oral Surgeon", "Oral Surgery"] },
      { name: "Orthodontics",         synonyms: ["Orthodontist", "Orthodontics"] },
      { name: "Orthopaedics",         synonyms: ["Orthopaedic Surgeon", "Orthopaedics"] },
      { name: "Paediatric Dentistry", synonyms: ["Paediatric Dentist", "Paediatric Dentistry"] },
      { name: "Periodontics",         synonyms: ["Periodontist", "Periodontics"] },
      { name: "Physiotherapy",        synonyms: ["Physiotherapist", "Physiotherapy"] },
      { name: "Podiatry",             synonyms: ["Podiatrist", "Podiatry"] },
    ],
  },
]

interface SpecialtyComboboxProps {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
}

export function SpecialtyCombobox({
  value,
  onValueChange,
  placeholder = "Select specialty",
}: SpecialtyComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [inputValue, setInputValue] = React.useState(value)
  const containerRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    setInputValue(value)
  }, [value])

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value)
    setOpen(true)
  }

  const handleSelect = (selectedValue: string) => {
    onValueChange(selectedValue)
    setInputValue(selectedValue)
    setOpen(false)
  }

  const handleClear = () => {
    onValueChange("")
    setInputValue("")
    inputRef.current?.focus()
  }

  const handleFocus = () => {
    setOpen(true)
  }

  const filteredGroups = specialtyGroups
    .map((group) => {
      const q = inputValue.toLowerCase()
      const groupMatches = group.group.toLowerCase().includes(q)
      return {
        ...group,
        items: group.items.filter((item) =>
          groupMatches ||
          item.name.toLowerCase().includes(q) ||
          item.synonyms.some((s) => s.toLowerCase().includes(q))
        ),
      }
    })
    .filter((group) => group.items.length > 0)

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Input
          ref={inputRef}
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleFocus}
          placeholder={placeholder}
          className="pr-16"
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {inputValue && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 hover:bg-muted rounded"
            >
              <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); inputRef.current?.focus() }}
            className="p-1"
          >
            <ChevronDown className={cn(
              "h-4 w-4 text-muted-foreground transition-transform",
              open && "rotate-180"
            )} />
          </button>
        </div>
      </div>

      {open && (
        <div className="absolute z-50 w-full mt-1 rounded-md border bg-popover shadow-lg">
          <div className="max-h-[300px] overflow-y-auto p-1">
            {filteredGroups.length === 0 ? (
              <div className="py-6 text-center text-sm text-muted-foreground">
                No specialty found.
              </div>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.group}>
                  {group.group && (
                    <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                      {group.group}
                    </div>
                  )}
                  {group.items.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleSelect(item.name)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-left hover:bg-accent hover:text-accent-foreground cursor-pointer",
                        value === item.name && "bg-accent"
                      )}
                    >
                      <Check
                        className={cn(
                          "h-4 w-4 shrink-0",
                          value === item.name ? "opacity-100" : "opacity-0"
                        )}
                      />
                      {item.name}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
