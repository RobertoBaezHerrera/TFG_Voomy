import { Platform, ViewStyle } from "react-native";

// Soft ambient shadows per docs/DESIGN.md (e1/e2/e3).
// Cross-platform: iOS uses shadow*, Android uses elevation, web uses boxShadow
// (RN-Web ≥ 0.19). Consume via spread, e.g. `style={{ ...shadows.e1, ... }}`.
type Shadow = ViewStyle & { boxShadow?: string };

const make = (
  iosOffsetY: number,
  iosRadius: number,
  iosOpacity: number,
  androidElevation: number,
  webColor: string,
  webOffsetY: number,
  webBlur: number,
): Shadow => {
  if (Platform.OS === "ios") {
    return {
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: iosOffsetY },
      shadowOpacity: iosOpacity,
      shadowRadius: iosRadius,
    };
  }
  if (Platform.OS === "android") {
    return { elevation: androidElevation };
  }
  // web (react-native-web)
  return {
    boxShadow: `0 ${webOffsetY}px ${webBlur}px ${webColor}`,
  };
};

export const shadows = {
  none: {} as Shadow,
  // e1 — cards / inputs (Y:4, Blur:12, 4% black)
  e1: make(4, 12, 0.04, 2, "rgba(15, 23, 42, 0.06)", 4, 12),
  // e2 — primary buttons / active states (Y:8, Blur:20, 8% primary)
  e2: make(8, 20, 0.08, 6, "rgba(4, 120, 87, 0.16)", 8, 20),
  // e3 — modales / bottom sheets (Y:12, Blur:24, 10% primary)
  e3: make(12, 24, 0.10, 12, "rgba(4, 120, 87, 0.20)", 12, 24),
} as const;
