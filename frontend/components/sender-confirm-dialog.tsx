"use client"

import { Button } from "@/components/ui/button"
import { Building2, MapPin, Phone, Mail, User, Check, X } from "lucide-react"

export interface SenderCandidate {
  id: string
  label: string
  salutation: string
  firstName: string
  lastName: string
  postNominals: string
  speciality: string
  clinicName: string
  addressLine1: string
  addressLine2: string
  phone: string
  email: string
  providerNumber: string
}

interface SenderConfirmDialogProps {
  candidate: SenderCandidate
  onConfirm: () => void
  onCancel: () => void
}

export function SenderConfirmDialog({ candidate, onConfirm, onCancel }: SenderConfirmDialogProps) {
  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onCancel} />

      {/* Dialog */}
      <div className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] max-w-[95vw] rounded-xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center gap-3 border-b border-border px-5 py-4 bg-card">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10">
            <User className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Switch Sender Address?</h3>
            <p className="text-[11px] text-muted-foreground">
              Dictation mentioned a clinic — confirm to update sender fields
            </p>
          </div>
        </div>

        {/* Sender details */}
        <div className="px-5 py-4 flex flex-col gap-3 bg-background">

          {/* Name */}
          <div className="flex items-start gap-3">
            <User className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-0.5">Sender</p>
              <p className="text-sm font-medium text-foreground">
                {[candidate.salutation, candidate.firstName, candidate.lastName, candidate.postNominals]
                  .filter(Boolean).join(" ")}
              </p>
              <p className="text-xs text-muted-foreground">{candidate.speciality}</p>
            </div>
          </div>

          {/* Clinic */}
          <div className="flex items-start gap-3">
            <Building2 className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-0.5">Clinic</p>
              <p className="text-sm text-foreground">{candidate.clinicName || "—"}</p>
            </div>
          </div>

          {/* Address */}
          <div className="flex items-start gap-3">
            <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-0.5">Address</p>
              <p className="text-sm text-foreground">{candidate.addressLine1 || "—"}</p>
              {candidate.addressLine2 && (
                <p className="text-sm text-foreground">{candidate.addressLine2}</p>
              )}
            </div>
          </div>

          {/* Phone */}
          <div className="flex items-start gap-3">
            <Phone className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-0.5">Phone</p>
              <p className="text-sm text-foreground">{candidate.phone || "—"}</p>
            </div>
          </div>

          {/* Email */}
          <div className="flex items-start gap-3">
            <Mail className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-0.5">Email</p>
              <p className="text-sm text-foreground">{candidate.email || "—"}</p>
            </div>
          </div>

        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3 bg-card">
          <Button variant="outline" size="sm" onClick={onCancel} className="h-8 px-4 text-xs">
            <X className="mr-1.5 h-3 w-3" />
            Keep Current
          </Button>
          <Button size="sm" onClick={onConfirm} className="h-8 px-4 text-xs">
            <Check className="mr-1.5 h-3 w-3" />
            Switch to This Sender
          </Button>
        </div>

      </div>
    </>
  )
}
