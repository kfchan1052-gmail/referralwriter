import { ref, uploadString, getDownloadURL } from "firebase/storage"
import { firebaseStorage, firebaseAuth } from "@/lib/firebase"

export async function uploadSignatureToStorage(dataUrl: string): Promise<string> {
  const user = firebaseAuth.currentUser
  if (!user) throw new Error("Not authenticated")

  const storageRef = ref(firebaseStorage, `signatures/${user.uid}/signature.png`)
  await uploadString(storageRef, dataUrl, "data_url")
  const downloadURL = await getDownloadURL(storageRef)
  return downloadURL
}
