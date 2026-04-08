export const lightColors = {
  // Backgrounds
  background: "#F8F9FA",
  surface: "#FFFFFF",
  surfaceSecondary: "#F1F3F4",
  surfaceTertiary: "#E8EAED",

  // Brand
  primary: "#0D1B2A",
  primaryLight: "#1B4F8A",
  accent: "#4a9eed",
  accentLight: "#D6E4F7",

  // Text
  textPrimary: "#0D1B2A",
  textSecondary: "#6B7E9A",
  textTertiary: "#9EA8B5",
  textInverse: "#FFFFFF",

  // Semantic
  success: "#22c55e",
  successLight: "#D4EDDA",
  warning: "#f59e0b",
  warningLight: "#FFF3CD",
  error: "#ef4444",
  errorLight: "#FDECEA",
  info: "#4a9eed",
  infoLight: "#D6E4F7",

  // Domain colours
  health: "#ef4444",
  healthLight: "#FDECEA",
  finance: "#22c55e",
  financeLight: "#D4EDDA",
  productivity: "#4a9eed",
  productivityLight: "#D6E4F7",
  news: "#8b5cf6",
  newsLight: "#EDE7F6",

  // Borders
  border: "#E9ECEF",
  borderStrong: "#CED4DA",

  // Tab bar
  tabBar: "#0D1B2A",
  tabBarActive: "#4a9eed",
  tabBarInactive: "#6B7E9A",
  tabBarBorder: "#1B4F8A",
};

export const darkColors: typeof lightColors = {
  // Backgrounds
  background: "#0D1117",
  surface: "#161B22",
  surfaceSecondary: "#21262D",
  surfaceTertiary: "#30363D",

  // Brand
  primary: "#E6EDF3",
  primaryLight: "#58A6FF",
  accent: "#58A6FF",
  accentLight: "#1F3A5C",

  // Text
  textPrimary: "#E6EDF3",
  textSecondary: "#8B949E",
  textTertiary: "#6E7681",
  textInverse: "#0D1117",

  // Semantic
  success: "#3FB950",
  successLight: "#1A3A2A",
  warning: "#D29922",
  warningLight: "#3A2E10",
  error: "#F85149",
  errorLight: "#3A1A1A",
  info: "#58A6FF",
  infoLight: "#1F3A5C",

  // Domain colours
  health: "#F85149",
  healthLight: "#3A1A1A",
  finance: "#3FB950",
  financeLight: "#1A3A2A",
  productivity: "#58A6FF",
  productivityLight: "#1F3A5C",
  news: "#BC8CFF",
  newsLight: "#2D1F4A",

  // Borders
  border: "#30363D",
  borderStrong: "#484F58",

  // Tab bar
  tabBar: "#0D1117",
  tabBarActive: "#58A6FF",
  tabBarInactive: "#6E7681",
  tabBarBorder: "#21262D",
};

export type ThemeColors = typeof lightColors;
