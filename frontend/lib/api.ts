import { firebaseAuth } from "@/lib/firebase"

/**
 * Wrapper around fetch that automatically attaches the Firebase ID token
 * as an Authorization: Bearer <token> header for authenticated API calls.
 */
export async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const token = await firebaseAuth.currentUser?.getIdToken()
  return fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
}
