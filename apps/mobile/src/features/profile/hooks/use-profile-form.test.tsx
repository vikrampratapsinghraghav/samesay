import { act, waitFor } from "@testing-library/react-native";
import { createTestServices, renderAppHook } from "../../../app-shell/testing.tsx";
import { useProfileForm } from "./use-profile-form.ts";

describe("useProfileForm", () => {
  it("locks the username until it may change again", async () => {
    const services = createTestServices();
    const me = await services.api.getMe();
    jest
      .spyOn(services.api, "getMe")
      .mockResolvedValue({ ...me, usernameChangeableAt: "2027-01-01T00:00:00.000Z" });
    const { result } = await renderAppHook(() => useProfileForm(jest.fn()), { services });
    await waitFor(() => {
      expect(result.current.lockedUntil).not.toBeNull();
    });
    expect(result.current.ready).toBe(true);
    await act(() => {
      result.current.setUsername("New Name");
    });
    expect(result.current.username).toBe("newname");
  });
});
