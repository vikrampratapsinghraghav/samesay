import { render } from "@testing-library/react-native";
import { useAppServices } from "./use-app-services.tsx";

function Probe() {
  useAppServices();
  return null;
}

describe("useAppServices", () => {
  it("says what is missing when used outside the providers", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    await expect(render(<Probe />)).rejects.toThrow("needs an AppServicesProvider");
  });
});
