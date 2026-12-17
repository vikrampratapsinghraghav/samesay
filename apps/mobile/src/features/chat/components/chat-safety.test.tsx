import { ApiError } from "@samesay/core";
import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { ChatSafety } from "./chat-safety.tsx";

const ZARINA = { id: "u-zarina", name: "Zarina" };

async function open(services = createTestServices()) {
  const onBlocked = jest.fn();
  const onClose = jest.fn();
  await renderApp(<ChatSafety person={ZARINA} visible onBlocked={onBlocked} onClose={onClose} />, {
    services,
  });
  return { onBlocked, onClose, services };
}

describe("ChatSafety", () => {
  it("blocks after a confirmation", async () => {
    const services = createTestServices();
    const block = jest.spyOn(services.api, "block").mockResolvedValue(undefined);
    const { onBlocked } = await open(services);
    await userEvent.press(screen.getByRole("button", { name: "Block Zarina" }));
    expect(screen.getByText("Block Zarina?")).toBeOnTheScreen();
    await userEvent.press(screen.getByRole("button", { name: "Block" }));
    await waitFor(() => {
      expect(onBlocked).toHaveBeenCalled();
    });
    expect(block).toHaveBeenCalledWith("u-zarina");
  });

  it("says why a block failed", async () => {
    const services = createTestServices();
    jest
      .spyOn(services.api, "block")
      .mockRejectedValue(
        new ApiError({ status: 403, code: "FORBIDDEN", message: "You can't block this person." }),
      );
    const { onBlocked } = await open(services);
    await userEvent.press(screen.getByRole("button", { name: "Block Zarina" }));
    await userEvent.press(screen.getByRole("button", { name: "Block" }));
    expect(await screen.findByText("You can't block this person.")).toBeOnTheScreen();
    expect(onBlocked).not.toHaveBeenCalled();
  });

  it("reports with a reason, then offers to block", async () => {
    const services = createTestServices();
    const report = jest.spyOn(services.api, "report").mockResolvedValue("report-1");
    await open(services);
    await userEvent.press(screen.getByRole("button", { name: "Report Zarina" }));
    expect(screen.getByRole("button", { name: "Send report" })).toBeDisabled();
    await userEvent.press(screen.getByRole("radio", { name: "Spam" }));
    await userEvent.type(screen.getByLabelText("Anything else? (optional)"), "  ads  ");
    await userEvent.press(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText("Thanks for telling us")).toBeOnTheScreen();
    expect(report).toHaveBeenCalledWith({ userId: "u-zarina", reason: "spam", note: "ads" });
    expect(screen.getByRole("button", { name: "Block Zarina" })).toBeOnTheScreen();
  });

  it("closes from Cancel and starts over at the menu", async () => {
    const { onClose } = await open();
    await userEvent.press(screen.getByRole("button", { name: "Report Zarina" }));
    await userEvent.press(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Report Zarina" })).toBeOnTheScreen();
  });
});
