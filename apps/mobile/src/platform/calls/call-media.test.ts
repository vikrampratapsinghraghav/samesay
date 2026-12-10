import { mediaProblem } from "./call-media.ts";

describe("mediaProblem", () => {
  it.each([
    ["NotAllowedError", "Allow the camera for Samesay in Settings, then try again."],
    ["SecurityError", "Allow the camera for Samesay in Settings, then try again."],
    ["NotFoundError", "No camera found on this phone."],
    ["NotReadableError", "Another app is using the camera. Close it, then try again."],
  ])("explains %s", (name, words) => {
    expect(mediaProblem({ name }, "camera")).toBe(words);
  });

  it("says nothing for anything else", () => {
    expect(mediaProblem(new Error("x"), "camera")).toBeNull();
    expect(mediaProblem("odd", "camera")).toBeNull();
  });
});
