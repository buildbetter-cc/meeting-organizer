// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ getUserBySessionToken: vi.fn() }));
const cookieStore = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("./service", () => ({ getAuthService: () => auth }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (cookieStore.value === undefined ? undefined : { value: cookieStore.value }) }),
}));

import {
  clearSessionCookie,
  getCurrentUser,
  getRequestUser,
  parseCookie,
  readSessionToken,
  sessionCookie,
} from "./session";

const user = { id: "u1", email: "ann@example.com", createdAt: new Date() };
const withCookie = (cookie?: string) => new Request("http://localhost/api", cookie ? { headers: { cookie } } : {});

beforeEach(() => {
  vi.clearAllMocks();
  cookieStore.value = undefined;
});

describe("parseCookie and readSessionToken", () => {
  it("returns null without a Cookie header", () => {
    expect(readSessionToken(withCookie())).toBeNull();
    expect(parseCookie(null, "bm_session")).toBeNull();
  });

  it("finds the session among several cookies", () => {
    expect(readSessionToken(withCookie("theme=dark; bm_session=abc123; other=x"))).toBe("abc123");
  });

  it("ignores similarly named cookies and malformed parts", () => {
    expect(readSessionToken(withCookie("xbm_session=nope; junk; bm_session_old=no"))).toBeNull();
  });

  it("treats an empty or badly encoded value as missing", () => {
    expect(readSessionToken(withCookie("bm_session="))).toBeNull();
    expect(readSessionToken(withCookie("bm_session=%E0%A4%A"))).toBeNull();
  });

  it("decodes an encoded value", () => {
    expect(parseCookie("a=x%3Dy", "a")).toBe("x=y");
  });
});

describe("sessionCookie", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const in30Days = new Date(now.getTime() + 30 * 24 * 3600 * 1000);

  it("sets a 30-day HttpOnly, SameSite=Lax cookie", () => {
    const c = sessionCookie("tok", in30Days, now, "development");
    expect(c).toBe("bm_session=tok; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000");
  });

  it("adds Secure only in production", () => {
    expect(sessionCookie("tok", in30Days, now, "production")).toMatch(/; Secure$/);
    expect(sessionCookie("tok", in30Days, now, "test")).not.toMatch(/Secure/);
  });

  it("never sets a negative Max-Age", () => {
    expect(sessionCookie("tok", now, in30Days, "test")).toContain("Max-Age=0");
  });
});

describe("clearSessionCookie", () => {
  it("expires the cookie immediately", () => {
    expect(clearSessionCookie("test")).toBe("bm_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
    expect(clearSessionCookie("production")).toMatch(/; Secure$/);
  });
});

describe("getRequestUser", () => {
  it("looks up the user from the request cookie", async () => {
    auth.getUserBySessionToken.mockResolvedValue(user);
    expect(await getRequestUser(withCookie("bm_session=abc"))).toBe(user);
    expect(auth.getUserBySessionToken).toHaveBeenCalledWith("abc");
  });

  it("returns null without a cookie, without a lookup", async () => {
    expect(await getRequestUser(withCookie())).toBeNull();
    expect(auth.getUserBySessionToken).not.toHaveBeenCalled();
  });
});

describe("getCurrentUser", () => {
  it("looks up the user from the page's cookies", async () => {
    cookieStore.value = "abc";
    auth.getUserBySessionToken.mockResolvedValue(user);
    expect(await getCurrentUser()).toBe(user);
    expect(auth.getUserBySessionToken).toHaveBeenCalledWith("abc");
  });

  it("returns null when signed out", async () => {
    expect(await getCurrentUser()).toBeNull();
  });
});
