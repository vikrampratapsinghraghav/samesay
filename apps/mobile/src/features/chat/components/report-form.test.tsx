import { ApiError } from "@samesay/core";
import { screen, userEvent } from "@testing-library/react-native";
import { createTestServices, renderApp } from "../../../app-shell/testing.tsx";
import { messageOf, ReportForm } from "./report-form.tsx";

describe("ReportForm", () => {
  it("sends without a note when none is written", async () => {
    const services = createTestServices();
    const report = jest.spyOn(services.api, "report").mockResolvedValue("report-1");
    const onSent = jest.fn();
    await renderApp(<ReportForm userId="u-1" onSent={onSent} onCancel={jest.fn()} />, {
      services,
    });
    await userEvent.press(screen.getByRole("radio", { name: "Abuse or threats" }));
    await userEvent.press(screen.getByRole("button", { name: "Send report" }));
    expect(report).toHaveBeenCalledWith({ userId: "u-1", reason: "abuse" });
    expect(onSent).toHaveBeenCalled();
  });

  it("shows the server's message when sending fails", async () => {
    const services = createTestServices();
    jest.spyOn(services.api, "report").mockRejectedValue(
      new ApiError({
        status: 429,
        code: "RATE_LIMITED",
        message: "Too many reports. Try later.",
      }),
    );
    await renderApp(<ReportForm userId="u-1" onSent={jest.fn()} onCancel={jest.fn()} />, {
      services,
    });
    await userEvent.press(screen.getByRole("radio", { name: "Something else" }));
    await userEvent.press(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByText("Too many reports. Try later.")).toBeOnTheScreen();
  });

  it("falls back to a plain message", () => {
    expect(messageOf(null)).toMatch(/Check your connection/);
  });
});
