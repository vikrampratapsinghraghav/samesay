import { createMockAuth } from "@samesay/core/mock";
import { act, screen, userEvent } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { CodeScreen } from "./code-screen.tsx";

const mockReplace = jest.fn();
let mockParams: Record<string, string | undefined> = { phone: "+998901234567" };
jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));

async function signedOut() {
  const auth = createMockAuth();
  await auth.signOut();
  return createTestServices({ auth });
}

describe("CodeScreen", () => {
  beforeEach(() => {
    mockParams = { phone: "+998901234567" };
    mockReplace.mockClear();
  });

  it("signs in as soon as six digits are in", async () => {
    const services = await signedOut();
    await renderApp(<CodeScreen />, { services });
    expect(screen.getByText(/\+998 90 123 4567/)).toBeOnTheScreen();
    await userEvent.type(screen.getByLabelText("6-digit code"), "123456");
    await act(async () => {
      await Promise.resolve();
    });
    expect(services.auth.userId()).not.toBeNull();
  });

  it("says when the code is wrong", async () => {
    await renderApp(<CodeScreen />, { services: await signedOut() });
    await userEvent.type(screen.getByLabelText("6-digit code"), "000000");
    expect(await screen.findByText(/didn't work/)).toBeOnTheScreen();
  });

  it("lets you ask for a new code only after the timer", async () => {
    jest.useFakeTimers();
    const services = await signedOut();
    const sendCode = jest.spyOn(services.auth, "sendCode");
    await renderApp(<CodeScreen />, { services });
    expect(screen.getByRole("button", { name: "Send a new code in 0:42" })).toBeDisabled();
    for (let i = 0; i < 42; i++) {
      await act(() => {
        jest.advanceTimersByTime(1000);
      });
    }
    jest.useRealTimers();
    await userEvent.press(screen.getByRole("button", { name: "Send a new code" }));
    expect(sendCode).toHaveBeenCalledWith("+998901234567");
  });

  it("goes back to the phone step without a usable number", async () => {
    mockParams = { phone: "not-a-number" };
    await renderApp(<CodeScreen />);
    expect(mockReplace).toHaveBeenCalledWith("/phone");
  });
});
