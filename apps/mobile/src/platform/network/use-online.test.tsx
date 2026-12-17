import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { createFakePorts } from "../fakes.ts";
import { PortsProvider } from "../ports.tsx";
import { useOnline } from "./use-online.ts";

describe("useOnline", () => {
  it("follows the phone's connection", async () => {
    let tell: (online: boolean) => void = () => undefined;
    const ports = createFakePorts({
      network: {
        onChange: (listener) => {
          tell = listener;
          return () => undefined;
        },
      },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <PortsProvider ports={ports}>{children}</PortsProvider>
    );
    const { result, unmount } = await renderHook(() => useOnline(), { wrapper });
    expect(result.current).toBe(true);
    await act(() => {
      tell(false);
    });
    expect(result.current).toBe(false);
    await unmount();
  });
});
