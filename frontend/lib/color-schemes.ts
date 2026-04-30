export type ColorSchemeKey =
  "pink" | "navy" | "charcoal" | "teal" | "green" | "purple"

export interface ColorScheme {
  background: string  // hex - header/footer background colour
  text: string        // hex - font colour that complements background
  accent: string      // hex - slightly darker shade for borders/dividers
}

export const COLOR_SCHEMES: Record<ColorSchemeKey, ColorScheme> = {
  pink:     { background: "#FF1A8C", text: "#FFFFFF", accent: "#C2185B" },
  navy:     { background: "#1A237E", text: "#F5F5F0", accent: "#3949AB" },
  charcoal: { background: "#37474F", text: "#A8E6CF", accent: "#4CAF50" },
  teal:     { background: "#00695C", text: "#FFFFFF", accent: "#004D40" },
  green:    { background: "#2E7D32", text: "#FFF8E1", accent: "#1B5E20" },
  purple:   { background: "#4A148C", text: "#FCE4EC", accent: "#6A1B9A" },
}
