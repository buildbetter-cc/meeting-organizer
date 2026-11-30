import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "./SiteHeader";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

beforeEach(() => {
  nav.pathname = "/";
});

describe("SiteHeader", () => {
  it("shows the product name and a new poll link", () => {
    render(<SiteHeader />);
    expect(screen.getByText("BetterMeet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New poll" })).toHaveAttribute("href", "/");
  });

  it("shows Sign in to signed-out visitors, returning to the current page", () => {
    nav.pathname = "/p/abc";
    render(<SiteHeader user={null} />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Fp%2Fabc");
    expect(screen.queryByRole("link", { name: "My polls" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });

  it("links plainly to /login from the home and sign-in pages", () => {
    const { unmount } = render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    unmount();
    nav.pathname = "/login/verify";
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("shows the email, My polls and a sign-out form when signed in", () => {
    render(<SiteHeader user={{ email: "ann@example.com" }} />);
    expect(screen.getByText("ann@example.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "My polls" })).toHaveAttribute("href", "/my");
    const signOut = screen.getByRole("button", { name: "Sign out" });
    expect(signOut).toHaveAttribute("type", "submit");
    const form = signOut.closest("form")!;
    expect(form).toHaveAttribute("action", "/api/auth/logout");
    expect(form).toHaveAttribute("method", "post");
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });
});
