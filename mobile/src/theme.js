export const colors = {
  // Exact tokens from frontend :root
  ink: '#0e1a2b',
  muted: '#5b6f88',
  line: '#d4dff0',
  paper: '#f0f5fd',
  white: '#ffffff',
  navy: '#0b2a5c',
  blue: '#1353c8',
  sky: '#3b82f6',
  teal: '#0d9488',
  amber: '#d97706',
  rose: '#e11d48',
  green: '#16a34a',
  panel: 'rgba(255,255,255,0.92)',
  radius: 14,
  shadow: '0 4px 24px rgba(11,42,92,0.10)',
  shadowLg: '0 12px 48px rgba(11,42,92,0.18)',
  timetableGridLine: 'rgba(148,163,184,.32)',
  timetableHeaderBg: '#eef4ff',
  timetableSideBg: '#f8fbff',
  timetableCardShadow: '0 4px 12px rgba(15,23,42,.08)',
  timetableCardShadowHover: '0 8px 18px rgba(15,23,42,.14)',

  // Helper aliases for mobile use (map to web tokens)
  primary: '#1353c8',
  primaryDark: '#0f47b0',
  background: '#f0f5fd',
  surface: '#ffffff',
  border: '#d4dff0',
  text: '#0e1a2b',
  subtle: '#64748b',
  cardShadow: 'rgba(11,42,92,0.10)',
}

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
}

export const typography = {
  fontFamilyBase: "DM Sans, system-ui, -apple-system, 'Segoe UI', sans-serif",
  headingFont: "DM Serif Display, serif",
  // Friendly short names for RN where possible (requires embedding fonts for exact match)
  // Use guaranteed native fonts so text remains visible even when custom fonts are not bundled.
  fontBaseName: 'System',
  fontHeadingName: 'System',
}

export const breakpoints = {
  smallPhone: 360,
  phone: 420,
  largePhone: 768,
  tablet: 992,
}

export const fontSizes = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  display: 34,
}

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
}

export default { colors, spacing, typography, breakpoints, fontSizes, radii }
