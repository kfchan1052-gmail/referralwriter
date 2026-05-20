export interface User {
  user_id: number
  account_no: string
  username: string
  role: string
  first_name: string
  last_name: string
  salutation: string
  post_nominals: string
  speciality: string
  clinic_name: string
  address_line1: string
  address_line2: string
  phone: string
  email: string
  provider_number: string
  ahpra_number: string
  signature_image?: string
  profile_photo?: string
  onboarding_complete?: boolean
  practitioner_id?: number | null
}
