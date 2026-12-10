import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ApiError } from "../api/errors.ts";
import { makeQueryClient, useServices } from "./provider.tsx";

describe("provider", () => {
  it("needs a provider above the hooks", () => {
    expect(() => renderHook(() => useServices())).toThrow(/CoreServicesProvider/);
  });

  it("retries blips but never a 4xx", () => {
    const retry = makeQueryClient().getDefaultOptions().queries?.retry;
    if (typeof retry !== "function") throw new Error("retry is not a function");
    const bad = new ApiError({ status: 404, code: "NOT_FOUND", message: "x" });
    expect(retry(0, bad)).toBe(false);
    expect(retry(0, new Error("blip"))).toBe(true);
    expect(retry(2, new Error("blip"))).toBe(false);
  });
});
