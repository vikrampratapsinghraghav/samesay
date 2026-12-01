import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { HomeScreen } from "./home-screen.tsx";

afterEach(cleanup);

describe("HomeScreen", () => {
  it("shows the app name", () => {
    render(<HomeScreen />);
    expect(screen.getByRole("heading", { name: "Samesay" })).toBeDefined();
  });
});
