import { createContext, useContext, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { DARK, LIGHT, type Palette } from "./tokens.ts";

export type Theme = { colors: Palette; dark: boolean };

const ThemeContext = createContext<Theme | null>(null);

/** Light or dark from the phone's setting; `scheme` forces one (tests, previews). */
export function ThemeProvider({
  children,
  scheme,
}: {
  children: ReactNode;
  scheme?: "light" | "dark";
}) {
  const system = useColorScheme();
  const dark = (scheme ?? system) === "dark";
  return <ThemeContext value={{ colors: dark ? DARK : LIGHT, dark }}>{children}</ThemeContext>;
}

/** The current theme; light when no provider is above (keeps primitives usable in isolation). */
export function useTheme(): Theme {
  return useContext(ThemeContext) ?? { colors: LIGHT, dark: false };
}
