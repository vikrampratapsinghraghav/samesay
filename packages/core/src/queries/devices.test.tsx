import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockServices, renderWithServices } from "../test/render.tsx";
import type { PushToken } from "../lib/push.ts";
import { usePushRegistration, useSignOut } from "./devices.ts";

const VOIP: PushToken = {
  token: "voip-1",
  platform: "ios",
  environment: "sandbox",
  purpose: "calls",
};
const APNS: PushToken = {
  token: "apns-1",
  platform: "ios",
  environment: "sandbox",
  purpose: "messages",
};

function withPhone(tokens: PushToken[]) {
  const services = mockServices();
  services.push = { tokens: () => Promise.resolve(tokens) };
  return services;
}

function Registers() {
  usePushRegistration();
  return null;
}

function SignOutButton() {
  const signOut = useSignOut();
  return (
    <button
      type="button"
      onClick={() => {
        signOut.mutate();
      }}
    >
      {signOut.isSuccess ? "Signed out" : "Sign out"}
    </button>
  );
}

describe("usePushRegistration", () => {
  it("registers every push token of this phone, with this install's id", async () => {
    const services = withPhone([VOIP, APNS]);
    renderWithServices(<Registers />, { services });
    await waitFor(() => {
      expect(services.mock.pushTokens()).toEqual(["voip-1", "apns-1"]);
    });
  });

  // iOS can issue a new token, and the backend forgets one Apple rejects; sending them again when
  // the app comes back to the front keeps calls ringing without a relaunch.
  it("registers again each time the phone reports a change", async () => {
    const services = withPhone([VOIP]);
    let changed = () => {};
    services.push.onChange = (listener) => {
      changed = listener;
      return () => {};
    };
    const register = vi.spyOn(services.api, "registerDevice");
    renderWithServices(<Registers />, { services });
    await waitFor(() => {
      expect(register).toHaveBeenCalledTimes(1);
    });
    changed();
    await waitFor(() => {
      expect(register).toHaveBeenCalledTimes(2);
    });
  });

  it("does nothing on the web, where there are no push tokens", async () => {
    const services = withPhone([]);
    const register = vi.spyOn(services.api, "registerDevice");
    renderWithServices(<Registers />, { services });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(register).not.toHaveBeenCalled();
  });
});

describe("useSignOut", () => {
  it("forgets this phone's push tokens, then signs out", async () => {
    const services = withPhone([VOIP]);
    await services.api.registerDevice({ ...VOIP, deviceId: "ios-1" });
    const signOut = vi.spyOn(services.auth, "signOut");
    renderWithServices(<SignOutButton />, { services });
    screen.getByRole("button", { name: "Sign out" }).click();
    await screen.findByRole("button", { name: "Signed out" });
    expect(services.mock.pushTokens()).toEqual([]);
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("still signs out when forgetting the phone fails", async () => {
    const services = withPhone([VOIP]);
    vi.spyOn(services.api, "forgetDevice").mockRejectedValue(new Error("offline"));
    const signOut = vi.spyOn(services.auth, "signOut");
    renderWithServices(<SignOutButton />, { services });
    screen.getByRole("button", { name: "Sign out" }).click();
    await screen.findByRole("button", { name: "Signed out" });
    expect(signOut).toHaveBeenCalledOnce();
  });
});
