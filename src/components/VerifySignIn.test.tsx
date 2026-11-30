import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { queueFetch, router, sentBody } from "@/test/next-mocks";
import { VerifySignIn } from "./VerifySignIn";

vi.mock("next/navigation", async () => {
  const { router } = await import("@/test/next-mocks");
  return { useRouter: () => router };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("VerifySignIn", () => {
  it("does not call the API just by rendering", () => {
    const fetchMock = queueFetch();
    render(<VerifySignIn token="tok" next="/p/abc" />);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("verifies on click, then navigates to next and refreshes", async () => {
    const fetchMock = queueFetch({ status: 200, body: { next: "/p/abc" } });
    render(<VerifySignIn token="tok" next="/p/abc" />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/verify", expect.objectContaining({ method: "POST" }));
    expect(sentBody(fetchMock)).toEqual({ token: "tok", next: "/p/abc" });
    expect(router.push).toHaveBeenCalledWith("/p/abc");
    expect(router.refresh).toHaveBeenCalled();
  });

  it("shows the expired message with a link to request a new one", async () => {
    queueFetch({ status: 400, body: { error: "This sign-in link has expired. Request a new one." } });
    render(<VerifySignIn token="tok" next="/p/abc" />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("expired");
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/login?next=%2Fp%2Fabc");
    expect(router.push).not.toHaveBeenCalled();
  });

  it("shows the invalid message straight away without a token", () => {
    render(<VerifySignIn token="" next="/" />);
    expect(screen.getByRole("alert")).toHaveTextContent("no longer valid");
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/login");
  });
});
