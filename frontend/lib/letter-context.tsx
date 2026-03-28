"use client"

import { createContext, useContext, useState, useEffect, useMemo, useCallback, type ReactNode } from "react"
import type { User } from "@/components/login-page"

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
}

const defaultData: LetterData = {
  senderSalutation: "Dr",
  senderFirstName: "Andrew",
  senderLastName: "Chan",
  senderPostNominals: "BDS MD FRACDS",
  senderSpeciality: "Dentist / Medical Doctor",
  senderAhpraNumber: "",
  senderClinicName: "Adelaide Tooth Removals & Dental Implants",
  senderAddressLine1: "480 Specialist Centre",
  senderAddressLine2: "480 North East Rd, Windsor Gardens, SA 5082",
  senderPhone: "(08) 8164 5546",
  senderEmail: "adelaidetoothremovals@gmail.com",
  senderProviderNumber: "419780XK",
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
  signatureImage: `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3003"}/public/images/signature.jpg`,
  footerStyle: "standard",
  headerStyle: "classic",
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
        senderSalutation: user.salutation || defaultData.senderSalutation,
        senderFirstName: user.first_name || defaultData.senderFirstName,
        senderLastName: user.last_name || defaultData.senderLastName,
        senderPostNominals: user.post_nominals || defaultData.senderPostNominals,
        senderSpeciality: user.speciality || defaultData.senderSpeciality,
        senderAhpraNumber: user.ahpra_number || defaultData.senderAhpraNumber,
        senderClinicName: user.clinic_name || defaultData.senderClinicName,
        senderAddressLine1: user.address_line1 || defaultData.senderAddressLine1,
        senderAddressLine2: user.address_line2 || defaultData.senderAddressLine2,
        senderPhone: user.phone || defaultData.senderPhone,
        senderEmail: user.email || defaultData.senderEmail,
        senderProviderNumber: user.provider_number || defaultData.senderProviderNumber,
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
