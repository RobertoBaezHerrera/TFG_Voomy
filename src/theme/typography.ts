import { Platform, TextStyle } from "react-native";

// Plus Jakarta Sans family names match @expo-google-fonts/plus-jakarta-sans exports.
// On web they resolve to CSS font-family registered by expo-font.
export const fonts = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semiBold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
  extraBold: "PlusJakartaSans_800ExtraBold",
} as const;

// React Native does not understand em units; convert DESIGN.md letterSpacing
// values relative to font-size at definition time.
const ls = (em: number, size: number) => Math.round(em * size * 100) / 100;

// New scale aligned with docs/DESIGN.md (display / headline / body / label).
const display: TextStyle = {
  fontFamily: fonts.bold,
  fontSize: 32,
  lineHeight: 40,
  letterSpacing: ls(-0.02, 32),
};

const headlineLg: TextStyle = {
  fontFamily: fonts.bold,
  fontSize: 28,
  lineHeight: 36,
};

const headlineMd: TextStyle = {
  fontFamily: fonts.bold,
  fontSize: 24,
  lineHeight: 32,
  letterSpacing: ls(-0.01, 24),
};

const headlineSm: TextStyle = {
  fontFamily: fonts.semiBold,
  fontSize: 20,
  lineHeight: 28,
};

const bodyLg: TextStyle = {
  fontFamily: fonts.regular,
  fontSize: 16,
  lineHeight: 24,
};

const bodyMd: TextStyle = {
  fontFamily: fonts.regular,
  fontSize: 14,
  lineHeight: 20,
};

const bodySm: TextStyle = {
  fontFamily: fonts.regular,
  fontSize: 13,
  lineHeight: 18,
};

const labelMd: TextStyle = {
  fontFamily: fonts.semiBold,
  fontSize: 12,
  lineHeight: 16,
  letterSpacing: ls(0.02, 12),
};

const labelSm: TextStyle = {
  fontFamily: fonts.medium,
  fontSize: 11,
  lineHeight: 14,
};

// On web the system font picks up weight from fontFamily name itself; on native
// some renderers honor fontWeight as well. Keeping fontWeight aligned avoids
// "fake bold" on platforms that fall back before the font finishes loading.
const withWeight = (style: TextStyle, weight: TextStyle["fontWeight"]): TextStyle =>
  Platform.OS === "web" ? style : { ...style, fontWeight: weight };

export const typography = {
  // Existing keys preserved for backwards compatibility (used in current screens).
  hero: { ...withWeight(display, "800") },
  title: { ...withWeight(headlineMd, "700") },
  subtitle: { ...withWeight(headlineSm, "600") },
  body: { ...withWeight(bodyLg, "400") },
  bodyBold: { ...withWeight({ ...bodyLg, fontFamily: fonts.semiBold }, "600") },
  caption: { ...withWeight(bodySm, "400") },
  button: { ...withWeight({ ...bodyLg, fontFamily: fonts.semiBold }, "600") },

  // New scale tokens from docs/DESIGN.md.
  display: { ...withWeight(display, "700") },
  headlineLg: { ...withWeight(headlineLg, "700") },
  headlineMd: { ...withWeight(headlineMd, "700") },
  headlineSm: { ...withWeight(headlineSm, "600") },
  bodyLg: { ...withWeight(bodyLg, "400") },
  bodyMd: { ...withWeight(bodyMd, "400") },
  bodySm: { ...withWeight(bodySm, "400") },
  labelMd: { ...withWeight(labelMd, "600") },
  labelSm: { ...withWeight(labelSm, "500") },
} satisfies Record<string, TextStyle>;
