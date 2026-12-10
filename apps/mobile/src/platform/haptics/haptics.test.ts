import { createHaptics } from "./haptics.ts";

jest.mock("expo-haptics", () => ({
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: { Success: "success", Warning: "warning" },
}));

describe("createHaptics", () => {
  it("taps, and never throws when the engine fails", async () => {
    const engine = {
      impactAsync: jest.fn(() => Promise.resolve()),
      notificationAsync: jest.fn(() => Promise.reject(new Error("no taptic engine"))),
    };
    const haptics = createHaptics(engine);
    haptics.tap();
    haptics.success();
    haptics.warning();
    await Promise.resolve();
    expect(engine.impactAsync).toHaveBeenCalledWith("light");
    expect(engine.notificationAsync).toHaveBeenCalledWith("success");
  });
});
