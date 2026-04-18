export type ColorSchemeKey =
  "green" | "blue" | "grey" | "pink" | "orange" | "cyan" | "magenta" | "purple"

export interface ColorScheme {
  background: string  // hex - pastel background for header/footer
  text: string        // hex - font colour that complements background
  accent: string      // hex - slightly darker shade for borders/dividers
}

export const COLOR_SCHEMES: Record<ColorSchemeKey, ColorScheme> = {
  green:   { background: "#d4edda", text: "#1a4731", accent: "#a8d5b5" },
  blue:    { background: "#cce5ff", text: "#003d7a", accent: "#99caff" },
  grey:    { background: "#e2e3e5", text: "#2d3436", accent: "#b2b6ba" },
  pink:    { background: "#fce4ec", text: "#6d1b3b", accent: "#f8bbd0" },
  orange:  { background: "#ffe8cc", text: "#7a3500", accent: "#ffcc99" },
  cyan:    { background: "#d0f4f7", text: "#005f6b", accent: "#9ee8ee" },
  magenta: { background: "#f3d0e8", text: "#6b0f4a", accent: "#e8a0d0" },
  purple:  { background: "#e8d5f5", text: "#3d1a6e", accent: "#d0aaf0" },
}
