import { ref, uploadBytes, getDownloadURL } from "firebase/storage"
import { firebaseStorage, firebaseAuth } from "@/lib/firebase"

export async function uploadProfilePhoto(file: File): Promise<string> {
  const user = firebaseAuth.currentUser
  if (!user) throw new Error("Not authenticated")
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg"
  const storageRef = ref(firebaseStorage, `photos/${user.uid}/profile.${ext}`)
  await uploadBytes(storageRef, file)
  return getDownloadURL(storageRef)
}
