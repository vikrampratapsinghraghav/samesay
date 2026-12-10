import { act } from "@testing-library/react-native";
import { renderAppHook } from "../../../app-shell/testing.tsx";
import { usePhoneSignIn } from "./use-phone-sign-in.ts";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

describe("usePhoneSignIn", () => {
  it("clears the problem as you type again", async () => {
    const { result } = await renderAppHook(() => usePhoneSignIn());
    await act(() => {
      result.current.sendCode();
    });
    expect(result.current.fieldError).toBe("Enter your phone number.");
    await act(() => {
      result.current.setPhone("9");
    });
    expect(result.current.fieldError).toBeNull();
  });
});
