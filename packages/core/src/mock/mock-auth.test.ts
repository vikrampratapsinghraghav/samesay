import { describe, expect, it, vi } from "vitest";
import { createMockAuth } from "./mock-auth.ts";

describe("createMockAuth", () => {
  it("accepts any 6-digit code but 000000, and reports sign-in changes", async () => {
    const auth = createMockAuth();
    const listener = vi.fn();
    const stop = auth.onChange(listener);
    expect(listener).toHaveBeenLastCalledWith(expect.any(String));
    await auth.signOut();
    expect(auth.userId()).toBeNull();
    expect(await auth.getToken()).toBeNull();
    expect(await auth.refreshToken()).toBeNull();
    expect(listener).toHaveBeenLastCalledWith(null);
    await auth.sendCode("+998901234567");
    await expect(auth.verifyCode("+998901234567", "000000")).rejects.toThrow();
    await expect(auth.verifyCode("+998901234567", "12")).rejects.toThrow();
    await auth.verifyCode("+998901234567", "123456");
    expect(await auth.getToken()).toBe("mock-token");
    stop();
  });
});
