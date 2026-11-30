// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ prisma: {} }));

describe("getPollService", () => {
  it("returns the same service instance every time", async () => {
    const { getPollService } = await import("./service");
    const service = getPollService();
    expect(typeof service.createPoll).toBe("function");
    expect(getPollService()).toBe(service);
  });
});

describe("getAuthService", () => {
  it("returns the same auth service instance every time", async () => {
    const { getAuthService } = await import("./service");
    const auth = getAuthService();
    expect(typeof auth.requestLink).toBe("function");
    expect(getAuthService()).toBe(auth);
  });
});
