import { describe, expect, it } from "vitest";
import { loginPath, safeNextPath } from "./auth-paths";

describe("safeNextPath", () => {
  it.each(["/", "/p/abc", "/my", "/p/abc?x=1#y"])("keeps the local path %s", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    ["https://evil.example/", "absolute URL"],
    ["//evil.example", "protocol-relative path"],
    ["/\\evil.example", "backslash trick"],
    ["", "empty string"],
    ["p/abc", "relative path"],
    ["/p/\nabc", "control character"],
    [undefined, "missing value"],
    [42, "non-string"],
  ] as [unknown, string][])("falls back to / for %s (%s)", (value) => {
    expect(safeNextPath(value)).toBe("/");
  });
});

describe("loginPath", () => {
  it("adds an encoded next parameter", () => {
    expect(loginPath("/p/abc")).toBe("/login?next=%2Fp%2Fabc");
  });

  it("omits next for the home page or an unsafe target", () => {
    expect(loginPath("/")).toBe("/login");
    expect(loginPath("https://evil.example")).toBe("/login");
  });
});
