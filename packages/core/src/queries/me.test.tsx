import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockServices, wrapperFor } from "../test/render.tsx";
import { useDeleteAccount, useFeatures, useMe, useSetUsername, useUpdateMe } from "./me.ts";

describe("me hooks", () => {
  it("reads and updates you", async () => {
    const services = mockServices();
    const wrapper = wrapperFor(services);
    const { result } = renderHook(
      () => ({ me: useMe(), update: useUpdateMe(), username: useSetUsername() }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.me.data).toBeDefined();
    });
    act(() => {
      result.current.update.mutate({ name: "Aziz" });
    });
    await waitFor(() => {
      expect(result.current.me.data?.name).toBe("Aziz");
    });
    act(() => {
      result.current.username.mutate("brand_new");
    });
    await waitFor(() => {
      expect(result.current.me.data?.username).toBe("brand_new");
    });
  });

  it("reads features and deletes the account", async () => {
    const services = mockServices();
    const wrapper = wrapperFor(services);
    const { result } = renderHook(() => ({ f: useFeatures(), del: useDeleteAccount() }), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.f.data?.calls).toBe(true);
    });
    act(() => {
      result.current.del.mutate();
    });
    await waitFor(() => {
      expect(result.current.del.isSuccess).toBe(true);
    });
  });
});
