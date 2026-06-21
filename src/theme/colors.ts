// Voomy Mobility System palette (Phase 2)
// Brand: Deep Emerald + Amber accent on Slate neutrals.
// Source: docs/DESIGN.md
export const colors = {
  // Primary — Deep Emerald
  primary: "#047857",
  primaryLight: "#D1FAE5",
  primaryDark: "#065F46",
  primarySoft: "#D1FAE5",

  // Secondary / Accent — Amber
  // (kept under "secondary" key for backward compat with existing screens)
  secondary: "#F59E0B",
  secondaryLight: "#FEF3C7",
  accent: "#F59E0B",
  accentLight: "#FEF3C7",
  accentDark: "#B45309",

  // Surfaces — Slate scale
  background: "#F8FAFC",
  surface: "#FFFFFF",
  surfaceAlt: "#F1F5F9",
  surfaceElevated: "#FFFFFF",
  overlay: "rgba(15, 23, 42, 0.5)",

  // Text — Slate
  text: "#0F172A",
  textSecondary: "#475569",
  textMuted: "#94A3B8",
  textOnPrimary: "#FFFFFF",

  // Borders
  border: "#E2E8F0",
  borderStrong: "#CBD5E1",
  borderFocus: "#047857",

  // States
  error: "#DC2626",
  errorLight: "#FEE2E2",
  errorBorder: "#FCA5A5",
  errorText: "#B91C1C",

  success: "#10B981",
  successLight: "#D1FAE5",

  warning: "#F59E0B",
  warningLight: "#FEF3C7",
} as const;
