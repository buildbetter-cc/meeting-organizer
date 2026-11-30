// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { appUrlFromEnv, createConsoleMailer, createResendMailer, mailerFromEnv } from "./mailer";

const message = { to: "ann@example.com", subject: "Sign in", text: "Link: https://x/y", html: "<p>Link</p>" };

describe("createResendMailer", () => {
  it("posts the message to Resend with the API key", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 200 }));
    await createResendMailer("re_key", "BetterMeet <hello@buildbetter.com>", fetchFn).send(message);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ Authorization: "Bearer re_key", "Content-Type": "application/json" });
    expect(JSON.parse(String(init.body))).toEqual({
      from: "BetterMeet <hello@buildbetter.com>",
      to: ["ann@example.com"],
      subject: "Sign in",
      text: "Link: https://x/y",
      html: "<p>Link</p>",
    });
  });

  it("throws when Resend rejects the email", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 422 }));
    await expect(createResendMailer("k", "f", fetchFn).send(message)).rejects.toThrow("HTTP 422");
  });
});

describe("createConsoleMailer", () => {
  it("logs the recipient and body", async () => {
    const log = vi.fn();
    await createConsoleMailer(log).send(message);
    expect(log.mock.calls[0][0]).toContain("ann@example.com");
    expect(log.mock.calls[0][0]).toContain("https://x/y");
  });
});

describe("mailerFromEnv", () => {
  it("uses Resend when a key and sender are set", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
    await mailerFromEnv({ RESEND_API_KEY: "k", EMAIL_FROM: "f" }).send(message);
    expect(fetchSpy).toHaveBeenCalledWith("https://api.resend.com/emails", expect.anything());
    fetchSpy.mockRestore();
  });

  it("requires EMAIL_FROM with a key", () => {
    expect(() => mailerFromEnv({ RESEND_API_KEY: "k" })).toThrow("EMAIL_FROM");
  });

  it("falls back to the console outside production", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    await mailerFromEnv({ NODE_ENV: "development" }).send(message);
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });

  it("refuses to run in production without a key", () => {
    expect(() => mailerFromEnv({ NODE_ENV: "production" })).toThrow("RESEND_API_KEY");
  });
});

describe("appUrlFromEnv", () => {
  it("uses APP_URL when set", () => {
    expect(appUrlFromEnv({ APP_URL: "https://meet.example", NODE_ENV: "production" })).toBe("https://meet.example");
  });

  it("defaults to localhost outside production", () => {
    expect(appUrlFromEnv({ NODE_ENV: "development" })).toBe("http://localhost:3000");
  });

  it("is required in production", () => {
    expect(() => appUrlFromEnv({ NODE_ENV: "production" })).toThrow("APP_URL");
  });
});
