import { describe, expect, it } from "vitest";
import { deviceId } from "./device-id.ts";

describe("deviceId", () => {
  it("is a valid device id and stays the same for this install", () => {
    const id = deviceId();
    expect(id).toMatch(/^[A-Za-z0-9._-]{1,64}$/);
    expect(deviceId()).toBe(id);
    expect(localStorage.getItem("samesay.device")).toBe(id);
  });
});
