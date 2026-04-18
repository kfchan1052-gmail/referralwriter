"use client"

import { createContext, useContext, useState, useEffect, useMemo, useCallback, type ReactNode } from "react"
import type { User } from "@/lib/types"

export interface LetterData {
  // Sender (header)
  senderSalutation: string
  senderFirstName: string
  senderLastName: string
  senderPostNominals: string
  senderSpeciality: string
  senderAhpraNumber: string
  senderClinicName: string
  senderAddressLine1: string
  senderAddressLine2: string
  senderPhone: string
  senderEmail: string
  senderProviderNumber: string
  // Recipient
  recipientSalutation: string
  recipientFirstName: string
  recipientLastName: string
  recipientSpeciality: string
  recipientClinicName: string
  recipientClinicAddressLine1: string
  recipientClinicAddressLine2: string
  recipientPhone: string
  recipientEmail: string
  // CC 2nd Recipient
  cc2Salutation: string
  cc2FirstName: string
  cc2LastName: string
  cc2Speciality: string
  cc2ClinicName: string
  cc2ClinicAddressLine1: string
  cc2ClinicAddressLine2: string
  cc2Phone: string
  cc2Email: string
  // Patient
  patientName: string
  patientDOB: string
  patientAddressLine1: string
  patientAddressLine2: string
  patientPhone: string
  // Date
  date: string
  // Body
  body: string
  // Signature
  signatureImage: string
  // Footer
  footerStyle: string
  // Header style
  headerStyle: string
  // Colour scheme
  colorScheme: string
}

const defaultData: LetterData = {
  senderSalutation: "",
  senderFirstName: "",
  senderLastName: "",
  senderPostNominals: "",
  senderSpeciality: "",
  senderAhpraNumber: "",
  senderClinicName: "",
  senderAddressLine1: "",
  senderAddressLine2: "",
  senderPhone: "",
  senderEmail: "",
  senderProviderNumber: "",
  recipientSalutation: "Dr",
  recipientFirstName: "",
  recipientLastName: "",
  recipientSpeciality: "",
  recipientClinicName: "",
  recipientClinicAddressLine1: "",
  recipientClinicAddressLine2: "",
  recipientPhone: "",
  recipientEmail: "",
  cc2Salutation: "Dr",
  cc2FirstName: "",
  cc2LastName: "",
  cc2Speciality: "",
  cc2ClinicName: "",
  cc2ClinicAddressLine1: "",
  cc2ClinicAddressLine2: "",
  cc2Phone: "",
  cc2Email: "",
  patientName: "",
  patientDOB: "",
  patientAddressLine1: "",
  patientAddressLine2: "",
  patientPhone: "",
  date: new Date().toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
  body: "",
  signatureImage: "",
  footerStyle: "standard",
  headerStyle: "classic",
  colorScheme: "green",
}

interface LetterContextType {
  data: LetterData
  setData: (data: LetterData) => void
  updateField: <K extends keyof LetterData>(key: K, value: LetterData[K]) => void
}

const LetterContext = createContext<LetterContextType | undefined>(undefined)

export function LetterProvider({ children, user }: { children: ReactNode; user?: User }) {

  const [data, setData] = useState<LetterData>(() => {
    if (user) {
      return {
        ...defaultData,
        senderSalutation: user.salutation || "",
        senderFirstName: user.first_name || "",
        senderLastName: user.last_name || "",
        senderPostNominals: user.post_nominals || "",
        senderSpeciality: user.speciality || "",
        senderAhpraNumber: user.ahpra_number || "",
        senderProviderNumber: user.provider_number || "",
        signatureImage: user.signature_image || "",
      }
    }
    return defaultData
  })

 const updateField = useCallback(<K extends keyof LetterData>(key: K, value: LetterData[K]) => {
  setData((prev) => ({ ...prev, [key]: value }))
}, [])

  const contextValue = useMemo(() => ({ data, setData, updateField }), [data, updateField])


  return (
    <LetterContext.Provider value={contextValue}>
      {children}
    </LetterContext.Provider>
  )
}

export function useLetterData() {
  const context = useContext(LetterContext)
  if (!context) {
    throw new Error("useLetterData must be used within a LetterProvider")
  }
  return context
}
