import { renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { ThemeProvider, useTheme } from "./theme.tsx";
import { DARK, LIGHT } from "./tokens.ts";

describe("theme", () => {
  it("is light without a provider", async () => {
    expect((await renderHook(() => useTheme())).result.current.colors).toBe(LIGHT);
  });

  it("follows the scheme it is given", async () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ThemeProvider scheme="dark">{children}</ThemeProvider>
    );
    const { result } = await renderHook(() => useTheme(), { wrapper });
    expect(result.current.dark).toBe(true);
    expect(result.current.colors).toBe(DARK);
  });
});
