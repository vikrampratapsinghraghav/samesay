import { waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import { useCallHistory } from "./use-call-history.ts";

describe("useCallHistory", () => {
  it("lists calls with who, how and when", async () => {
    const services = createTestServices();
    const missed = services.mock.simulateIncomingCall("video");
    await services.api.declineCall(missed.id);
    const { result } = await renderAppHook(() => useCallHistory(), { services });
    await waitFor(() => {
      expect(result.current.rows.length).toBeGreaterThan(0);
    });
    const row = result.current.rows.find((r) => r.key === missed.id);
    expect(row?.type).toBe("video");
    expect(row?.detail).toMatch(/Video$/);
    expect(row?.time).not.toBe("");
    expect(result.current.rows.every((r) => r.detail.length > 0)).toBe(true);
  });
});
