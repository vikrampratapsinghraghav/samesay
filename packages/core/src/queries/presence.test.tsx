import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockServices, wrapperFor } from "../test/render.tsx";
import { useOnlinePeople, useStayOnline } from "./presence.ts";

describe("presence hooks", () => {
  it("follows who is online", () => {
    const services = mockServices();
    const { result } = renderHook(
      () => {
        useStayOnline();
        return useOnlinePeople();
      },
      { wrapper: wrapperFor(services) },
    );
    expect(result.current.size).toBe(0);
    act(() => {
      services.mock.setOnline(["u1"]);
    });
    expect(result.current.has("u1")).toBe(true);
  });
});
