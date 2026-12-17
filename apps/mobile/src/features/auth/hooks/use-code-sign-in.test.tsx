import { act, waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import { useCodeSignIn } from "./use-code-sign-in.ts";

describe("useCodeSignIn", () => {
  it("shows why a new code couldn't be sent", async () => {
    const services = createTestServices();
    jest.spyOn(services.auth, "sendCode").mockRejectedValueOnce(new Error("offline"));
    const { result } = await renderAppHook(() => useCodeSignIn("+998901234567"), { services });
    await act(() => {
      result.current.resend();
    });
    await waitFor(() => {
      expect(result.current.error).toBe("Couldn't send a new code. Try again.");
    });
    await act(() => {
      result.current.submit();
    });
    expect(result.current.checking).toBe(false);
  });
});
