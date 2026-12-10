import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PEOPLE } from "../mock/mock-data.ts";
import { mockServices, wrapperFor } from "../test/render.tsx";
import { useBlocks, useBlockToggle, useReport } from "./safety.ts";

describe("safety hooks", () => {
  it("blocks, lists and unblocks someone", async () => {
    const person = PEOPLE[0];
    if (!person) throw new Error("no people");
    const services = mockServices();
    const { result } = renderHook(
      () => ({ blocks: useBlocks(), toggle: useBlockToggle(), report: useReport() }),
      { wrapper: wrapperFor(services) },
    );
    act(() => {
      result.current.toggle.mutate({ userId: person.id, blocked: true });
    });
    await waitFor(() => {
      expect(result.current.blocks.data?.map((p) => p.id)).toEqual([person.id]);
    });
    act(() => {
      result.current.toggle.mutate({ userId: person.id, blocked: false });
    });
    await waitFor(() => {
      expect(result.current.blocks.data).toEqual([]);
    });
    act(() => {
      result.current.report.mutate({ userId: person.id, reason: "spam" });
    });
    await waitFor(() => {
      expect(result.current.report.data).toBeDefined();
    });
  });
});
