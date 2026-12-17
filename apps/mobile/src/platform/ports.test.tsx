import { renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { createFakePorts } from "./fakes.ts";
import { PortsProvider, usePorts } from "./ports.tsx";

describe("ports", () => {
  it("needs a provider", async () => {
    await expect(renderHook(() => usePorts())).rejects.toThrow(/PortsProvider/);
  });

  it("gives features the ports it was handed", async () => {
    const ports = createFakePorts();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <PortsProvider ports={ports}>{children}</PortsProvider>
    );
    const { result } = await renderHook(() => usePorts(), { wrapper });
    expect(result.current).toBe(ports);
    const listener = jest.fn();
    result.current.network.onChange(listener)();
    expect(listener).toHaveBeenCalledWith(true);
    result.current.haptics.tap();
  });
});
