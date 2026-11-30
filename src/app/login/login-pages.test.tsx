import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", async () => {
  const { router } = await import("@/test/next-mocks");
  return { useRouter: () => router };
});

import LoginPage from "./page";
import VerifyPage from "./verify/page";

const sp = <T,>(v: T) => Promise.resolve(v);

describe("login page", () => {
  it("shows the email form", async () => {
    render(await LoginPage({ searchParams: sp({ next: "/p/abc" }) }));
    expect(screen.getByRole("heading", { level: 1, name: "Sign in to BetterMeet" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
  });
});

describe("verify page", () => {
  it("shows the confirm button for a token", async () => {
    render(await VerifyPage({ searchParams: sp({ token: "tok", next: "/my" }) }));
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("drops an unsafe next path", async () => {
    render(await VerifyPage({ searchParams: sp({ next: "https://evil.example" }) }));
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/login");
  });
});
