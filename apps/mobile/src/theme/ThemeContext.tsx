import { createContext, useContext, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { lightColors, darkColors } from "./colors";
import { createStorage } from "@/utils/storage";

export type ThemeMode = "light" | "dark" | "system";

const themeStorage = createStorage("theme");

type ThemeContextType = {
  colors: typeof lightColors;
  mode: ThemeMode;
  isDark: boolean;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextType>({
  colors: lightColors,
  mode: "system",
  isDark: false,
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>(() => {
    const stored = themeStorage.getString("mode") as ThemeMode | undefined;
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
    return "system";
  });

  const isDark =
    mode === "dark" || (mode === "system" && systemScheme === "dark");
  const colors = isDark ? darkColors : lightColors;

  const setMode = (newMode: ThemeMode) => {
    setModeState(newMode);
    themeStorage.set("mode", newMode);
  };

  return (
    <ThemeContext.Provider value={{ colors, mode, isDark, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
