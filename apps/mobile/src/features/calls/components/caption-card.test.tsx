import { screen } from "@testing-library/react-native";
import { renderApp } from "../../../app-shell/testing.tsx";
import { CaptionCard } from "./caption-card.tsx";

describe("CaptionCard", () => {
  it("shows the translation with the original under it", async () => {
    await renderApp(
      <CaptionCard
        speaker="Dad"
        caption={{ speaker: "u", original: "Salom", translated: "Hello", lang: "en" }}
      />,
    );
    expect(screen.getByText("Hello")).toBeOnTheScreen();
    expect(screen.getByText("Salom")).toBeOnTheScreen();
  });

  it("shows the original alone when it couldn't be translated", async () => {
    await renderApp(
      <CaptionCard
        speaker="Dad"
        caption={{ speaker: "u", original: "Salom", translated: null, lang: "uz" }}
      />,
    );
    expect(screen.getByLabelText("Dad: Salom")).toBeOnTheScreen();
    expect(screen.getAllByText("Salom")).toHaveLength(1);
  });
});
