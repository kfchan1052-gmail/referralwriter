// Central API configuration
// Set NEXT_PUBLIC_API_URL in your .env.local or Railway environment variables
// to point to your deployed backend URL.
// Falls back to localhost:3003 for local development.

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3003"
