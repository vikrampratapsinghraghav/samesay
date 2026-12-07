import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/errors.ts";
import { mockServices, renderWithServices } from "../test/services.tsx";
import { SignInScreen } from "./sign-in-screen.tsx";

afterEach(cleanup);

describe("SignInScreen", () => {
  it("asks for the phone number", () => {
    renderWithServices(<SignInScreen state="default" />);
    expect(screen.getByRole("heading", { name: "Your phone number" })).toBeDefined();
    expect(screen.getByLabelText("Phone number")).toBeDefined();
    expect(screen.getByRole("button", { name: "Send code" })).toBeDefined();
  });

  it("offers phone sign-in only, no guest option", () => {
    renderWithServices(<SignInScreen />);
    expect(screen.queryByRole("button", { name: /guest/i })).toBeNull();
  });

  it("shows Sending… while the code goes out", () => {
    renderWithServices(<SignInScreen state="sending" />);
    expect(screen.getByRole("button", { name: "Sending…" })).toHaveProperty("disabled", true);
  });

  it("explains an invalid number", () => {
    renderWithServices(<SignInScreen state="invalid" />);
    expect(screen.getByRole("alert").textContent).toContain("too short");
  });

  it("explains having no network", () => {
    renderWithServices(<SignInScreen state="offline" />);
    expect(screen.getByRole("alert").textContent).toContain("No internet");
  });

  describe("on real data", () => {
    const setup = () => {
      const services = mockServices();
      const sendCode = vi.spyOn(services.auth, "sendCode");
      renderWithServices(<SignInScreen />, { services, route: { screen: "sign-in" } });
      const type = (value: string) => {
        fireEvent.change(screen.getByLabelText("Phone number"), { target: { value } });
      };
      const send = () => {
        fireEvent.click(screen.getByRole("button", { name: "Send code" }));
      };
      return { sendCode, type, send };
    };

    it("starts with an empty number and won't send it", () => {
      const { sendCode, send } = setup();
      expect(screen.getByLabelText("Phone number")).toHaveProperty("value", "");
      send();
      expect(screen.getByRole("alert").textContent).toContain("Enter your phone number");
      expect(sendCode).not.toHaveBeenCalled();
    });

    it("sends the code to the chosen country's number", async () => {
      const { sendCode, type, send } = setup();
      fireEvent.change(screen.getByRole("combobox", { name: "Country code" }), {
        target: { value: "UZ" },
      });
      type("90 123 45 67");
      send();
      await waitFor(() => {
        expect(sendCode).toHaveBeenCalledWith("+998901234567");
      });
    });

    it("keeps a number typed with its own + code", async () => {
      const { sendCode, type, send } = setup();
      type("+1 201 555 0123");
      send();
      await waitFor(() => {
        expect(sendCode).toHaveBeenCalledWith("+12015550123");
      });
    });

    it("says to use numbers only when letters are typed", () => {
      const { sendCode, type, send } = setup();
      type("50 12a 4567");
      send();
      expect(screen.getByRole("alert").textContent).toContain("numbers only");
      expect(sendCode).not.toHaveBeenCalled();
    });

    it("sends from the keyboard's Send key too", async () => {
      const { sendCode, type } = setup();
      type("90 123 45 67");
      fireEvent.submit(screen.getByLabelText("Phone number"));
      await waitFor(() => {
        expect(sendCode).toHaveBeenCalledOnce();
      });
    });

    it("shows one error at a time", async () => {
      const { sendCode, type, send } = setup();
      sendCode.mockRejectedValueOnce(
        new ApiError({ status: 400, code: "AUTH", message: "Too many tries. Wait a minute." }),
      );
      type("90 123 45 67");
      send();
      await screen.findByText(/Too many tries/);
      type("90 1");
      send();
      expect(screen.getAllByRole("alert")).toHaveLength(1);
      expect(screen.queryByText(/Too many tries/)).toBeNull();
    });

    it("never shows raw error text", async () => {
      const { sendCode, type, send } = setup();
      sendCode.mockRejectedValueOnce(new TypeError("Failed to fetch"));
      type("90 123 45 67");
      send();
      const alert = await screen.findByRole("alert");
      expect(alert.textContent).not.toContain("Failed to fetch");
      expect(alert.textContent).toContain("Couldn't send the code");
    });
  });
});
