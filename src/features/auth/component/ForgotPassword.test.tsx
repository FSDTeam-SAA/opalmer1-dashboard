import { fireEvent, render, screen } from "@testing-library/react";
import ForgotPassword from "./ForgotPassword";
import { requestPasswordReset, resetPassword } from "../api/auth.api";

jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams("role=administrator") }));
jest.mock("../api/auth.api", () => ({ requestPasswordReset: jest.fn(), resetPassword: jest.fn() }));

it("requests a code, sets the new password and returns to the right login page", async () => {
  jest.mocked(requestPasswordReset).mockResolvedValue("A code has been sent.");
  jest.mocked(resetPassword).mockRejectedValueOnce(new Error("Invalid or expired reset code")).mockResolvedValue("Password reset.");
  render(<ForgotPassword />);
  fireEvent.change(screen.getByLabelText("Your ID or email"), { target: { value: " ADMIN1 " } });
  fireEvent.click(screen.getByRole("button", { name: "Send reset code" }));
  fireEvent.change(await screen.findByLabelText("Reset code"), { target: { value: "12345678" } });
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: "new-pass-1" } });
  fireEvent.change(screen.getByLabelText("Repeat new password"), { target: { value: "different1" } });
  fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
  expect(await screen.findByText("The two passwords do not match.")).toBeInTheDocument();
  expect(resetPassword).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Repeat new password"), { target: { value: "new-pass-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
  expect(await screen.findByText("Invalid or expired reset code")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save new password" }));
  expect(await screen.findByText("Password reset.")).toBeInTheDocument();
  expect(resetPassword).toHaveBeenLastCalledWith("ADMIN1", "12345678", "new-pass-1");
  expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login?role=administrator");
});
