import { ApiError } from "@samesay/core";
import { act, waitFor } from "@testing-library/react-native";
import { renderAppHook } from "../../../app-shell/testing.tsx";
import { plainError, useSendCode, useVerifyCode } from "./use-send-code.ts";

describe("sign-in hooks", () => {
  it("sends a code and checks it", async () => {
    const { result, services } = await renderAppHook(() => ({
      send: useSendCode(),
      verify: useVerifyCode(),
    }));
    await services.auth.signOut();
    await act(() => result.current.send.mutateAsync("+998901234567"));
    await act(() => result.current.verify.mutateAsync({ phone: "+998901234567", code: "123456" }));
    expect(services.auth.userId()).not.toBeNull();
  });

  it("rejects a wrong code with plain words", async () => {
    const verify = await renderAppHook(() => useVerifyCode());
    await act(async () => {
      await verify.result.current
        .mutateAsync({ phone: "+998901234567", code: "000000" })
        .catch(() => undefined);
    });
    // The error state reaches the hook on query's next notify tick.
    await waitFor(() => {
      expect(plainError(verify.result.current.error, "x")).toMatch(/didn't work/);
    });
  });

  it("keeps unknown failures generic", () => {
    expect(plainError(new Error("socket hang up"), "Try again.")).toBe("Try again.");
    expect(plainError(new ApiError({ status: 429, code: "RATE", message: "Too many" }), "x")).toBe(
      "Too many",
    );
  });
});
