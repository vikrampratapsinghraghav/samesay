import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ProfileCard,
  SettingsGroup,
  SettingsRow,
  SettingsSwitchRow,
  SettingsTile,
} from "./settings.tsx";

afterEach(cleanup);

describe("Settings parts", () => {
  it("profile card and tiles open their pages", () => {
    const onProfile = vi.fn();
    const onTile = vi.fn();
    render(
      <>
        <ProfileCard name="Vikram" phone="+971 50 123 4567" onOpen={onProfile} />
        <SettingsTile icon="translate" title="My language" value="English" onOpen={onTile} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Vikram/ }));
    fireEvent.click(screen.getByRole("button", { name: /My language/ }));
    expect(onProfile).toHaveBeenCalledOnce();
    expect(onTile).toHaveBeenCalledOnce();
  });

  it("switch rows are named by their label and the whole row toggles", () => {
    const onChange = vi.fn();
    render(
      <SettingsGroup>
        <SettingsSwitchRow icon="captions" label="Show captions" checked onChange={onChange} />
      </SettingsGroup>,
    );
    fireEvent.click(screen.getByRole("switch", { name: "Show captions" }));
    fireEvent.click(screen.getByText("Show captions"));
    expect(onChange).toHaveBeenNthCalledWith(1, false);
    expect(onChange).toHaveBeenNthCalledWith(2, false);
  });

  it("rows open their page", () => {
    const onOpen = vi.fn();
    render(
      <SettingsGroup>
        <SettingsRow icon="sign-out" label="Sign out" danger onOpen={onOpen} />
      </SettingsGroup>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
