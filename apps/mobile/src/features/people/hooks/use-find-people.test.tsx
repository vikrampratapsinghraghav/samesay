import { ApiError } from "@samesay/core";
import { waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import { useFindPeople } from "./use-find-people.ts";

const find = (typed: string, services = createTestServices()) =>
  renderAppHook(() => useFindPeople(typed), { services });

describe("useFindPeople", () => {
  it("hints until there's enough to search", async () => {
    const { result } = await find("za");
    expect(result.current).toEqual({ state: "hint" });
  });

  it("finds people by name after a pause", async () => {
    const { result } = await find("zar");
    await waitFor(() => {
      expect(result.current).toMatchObject({ state: "found", people: [{ username: "zarina" }] });
    });
  });

  it("finds someone by a whole phone number, or says nobody has it", async () => {
    const found = await find("+998 90 111 22 33");
    await waitFor(() => {
      expect(found.result.current).toMatchObject({ state: "found" });
    });
  });

  it("says nobody has a number it doesn't know", async () => {
    const { result } = await find("+998 90 000 00 00");
    await waitFor(() => {
      expect(result.current).toEqual({ state: "nobody", byPhone: true });
    });
  });

  it("says nobody was found by name", async () => {
    const { result } = await find("qqq");
    await waitFor(() => {
      expect(result.current).toEqual({ state: "nobody", byPhone: false });
    });
  });

  it("reports a failed search in plain words", async () => {
    const base = createTestServices();
    const fail = () =>
      Promise.reject(new ApiError({ status: 429, code: "RATE_LIMITED", message: "Too many" }));
    const services = { ...base, api: { ...base.api, searchPeople: fail, findPersonByPhone: fail } };
    const byName = await find("zar", services);
    await waitFor(() => {
      expect(byName.result.current).toEqual({ state: "error", message: "Too many" });
    });
  });

  it("reports a failed phone lookup in plain words", async () => {
    const base = createTestServices();
    const fail = () =>
      Promise.reject(new ApiError({ status: 429, code: "RATE_LIMITED", message: "Slow down" }));
    const services = { ...base, api: { ...base.api, findPersonByPhone: fail } };
    const { result } = await find("+998 90 111 22 33", services);
    await waitFor(() => {
      expect(result.current).toEqual({ state: "error", message: "Slow down" });
    });
  });
});
