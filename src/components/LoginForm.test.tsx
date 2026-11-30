import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { queueFetch, sentBody } from "@/test/next-mocks";
import { LoginForm } from "./LoginForm";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("LoginForm", () => {
  it("requests a link with the email and next path, then shows the sent state", async () => {
    const fetchMock = queueFetch({ status: 200, body: { ok: true } });
    render(<LoginForm next="/p/abc" />);
    await userEvent.type(screen.getByLabelText("Email address"), "ann@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/request-link", expect.objectContaining({ method: "POST" }));
    expect(sentBody(fetchMock)).toEqual({ email: "ann@example.com", next: "/p/abc" });
    expect(await screen.findByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("ann@example.com");
  });

  it("goes back to the form to use a different email", async () => {
    queueFetch({ status: 200, body: { ok: true } });
    render(<LoginForm next="/" />);
    await userEvent.type(screen.getByLabelText("Email address"), "ann@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    await userEvent.click(await screen.findByRole("button", { name: "Use a different email" }));
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
  });

  it("requires an email before sending", async () => {
    const fetchMock = queueFetch();
    render(<LoginForm next="/" />);
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter your email address.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the server's field error for an invalid email", async () => {
    queueFetch({ status: 400, body: { error: "Check", fields: { email: "Enter a valid email address, like name@example.com." } } });
    render(<LoginForm next="/" />);
    await userEvent.type(screen.getByLabelText("Email address"), "nope");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a valid email address");
  });

  it("shows the rate-limit message", async () => {
    queueFetch({ status: 429, body: { error: "Too many sign-in links were requested for this email. Try again in 15 minutes." } });
    render(<LoginForm next="/" />);
    await userEvent.type(screen.getByLabelText("Email address"), "ann@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again in 15 minutes.");
  });
});
