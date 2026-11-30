// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { appUrlFromEnv, createConsoleMailer, createResendMailer, mailerFromEnv, resendErrorReason } from "./mailer";

const message = { to: "ann@example.com", subject: "Sign in", text: "Link: https://x/y", html: "<p>Link</p>" };

describe("createResendMailer", () => {
  it("posts the message to Resend with the API key", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 200 }));
    await createResendMailer("re_key", "BetterMeet <hello@buildbetter.cc>", fetchFn).send(message);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ Authorization: "Bearer re_key", "Content-Type": "application/json" });
    expect(JSON.parse(String(init.body))).toEqual({
      from: "BetterMeet <hello@buildbetter.cc>",
      to: ["ann@example.com"],
      subject: "Sign in",
      text: "Link: https://x/y",
      html: "<p>Link</p>",
    });
  });

  it("throws when Resend rejects the email", async () => {
    const fetchFn = vi.fn(async () => new Response("{}", { status: 422 }));
    await expect(createResendMailer("k", "f", fetchFn).send(message)).rejects.toThrow(
      "Resend rejected the email (HTTP 422).",
    );
  });

  it("includes Resend's reason in the error", async () => {
    const body = JSON.stringify({
      statusCode: 403,
      name: "validation_error",
      message: "The buildbetter.com domain is not verified. Please, add and verify your domain.",
    });
    const fetchFn = vi.fn(async () => new Response(body, { status: 403 }));
    await expect(createResendMailer("k", "f", fetchFn).send(message)).rejects.toThrow(
      "Resend rejected the email (HTTP 403): The buildbetter.com domain is not verified. Please, add and verify your domain.",
    );
  });
});

describe("resendErrorReason", () => {
  const res = (body: string) => new Response(body, { status: 403 });

  it("uses the JSON message field", async () => {
    expect(await resendErrorReason(res('{"message":"API key is invalid","name":"validation_error"}'))).toBe(
      "API key is invalid",
    );
  });

  it("falls back to the raw body when it is not JSON or has no message", async () => {
    expect(await resendErrorReason(res("Forbidden"))).toBe("Forbidden");
    expect(await resendErrorReason(res('{"error":"nope"}'))).toBe('{"error":"nope"}');
  });

  it("returns an empty string for an empty body", async () => {
    expect(await resendErrorReason(res(""))).toBe("");
    expect(await resendErrorReason(new Response(null, { status: 403 }))).toBe("");
    expect(await resendErrorReason(res("{}"))).toBe("");
  });

  it("collapses whitespace and truncates long bodies", async () => {
    expect(await resendErrorReason(res("line one\n\n  line two"))).toBe("line one line two");
    const long = await resendErrorReason(res("x".repeat(500)));
    expect(long).toHaveLength(301);
    expect(long.endsWith("…")).toBe(true);
  });

  it("returns an empty string if the body cannot be read", async () => {
    const broken = { text: async () => { throw new Error("stream error"); } } as unknown as Response;
    expect(await resendErrorReason(broken)).toBe("");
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
