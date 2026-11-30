// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { createFakeMailer, createMemoryAuthRepo, linkFrom } from "@/test/memory-auth-repo";
import { createAuthService, signInEmail, type AuthService } from "./auth-service";
import { ServiceError } from "./errors";
import { hashToken } from "./tokens";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

let clock: number;
let store: ReturnType<typeof createMemoryAuthRepo>;
let mailer: ReturnType<typeof createFakeMailer>;
let auth: AuthService;

beforeEach(() => {
  clock = Date.UTC(2026, 11, 1, 9);
  store = createMemoryAuthRepo();
  mailer = createFakeMailer();
  auth = createAuthService(store.repo, mailer, { appUrl: "https://meet.example", now: () => new Date(clock) });
});

const advance = (ms: number) => {
  clock += ms;
};

async function linkFor(email: string, next?: string) {
  await auth.requestLink({ email, next });
  return linkFrom(mailer.sent[mailer.sent.length - 1]);
}

async function signIn(email: string) {
  const link = await linkFor(email);
  return auth.verifyLink({ token: link.searchParams.get("token") });
}

async function expectError(p: Promise<unknown>, code: string, message?: RegExp) {
  const err = await p.then(() => null, (e: unknown) => e);
  expect(err).toBeInstanceOf(ServiceError);
  expect((err as ServiceError).code).toBe(code);
  if (message) expect((err as ServiceError).message).toMatch(message);
  return err as ServiceError;
}

describe("requestLink", () => {
  it("emails a sign-in link to a valid address", async () => {
    await auth.requestLink({ email: "ann@example.com" });
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0].to).toBe("ann@example.com");
    expect(mailer.sent[0].subject).toBe("Sign in to BetterMeet");
    const link = linkFrom(mailer.sent[0]);
    expect(link.origin + link.pathname).toBe("https://meet.example/login/verify");
    expect(link.searchParams.get("token")).toMatch(/^[A-Za-z0-9_-]{32}$/);
  });

  it("stores only a hash of the token", async () => {
    const token = (await linkFor("ann@example.com")).searchParams.get("token")!;
    expect(store.tokens[0].tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(store.tokens)).not.toContain(token);
  });

  it("rejects an invalid email without sending", async () => {
    const err = await expectError(auth.requestLink({ email: "not-an-email" }), "validation");
    expect(err.fields.email).toBeDefined();
    expect(mailer.sent).toHaveLength(0);
  });

  it("responds the same for new and existing accounts", async () => {
    await signIn("ann@example.com");
    await expect(auth.requestLink({ email: "ann@example.com" })).resolves.toBeUndefined();
    await expect(auth.requestLink({ email: "bob@example.com" })).resolves.toBeUndefined();
  });

  it("does not create an account when a link is only requested", async () => {
    await auth.requestLink({ email: "carol@example.com" });
    expect(store.users.size).toBe(0);
  });

  it("carries a safe next path into the link, and drops an unsafe one", async () => {
    expect((await linkFor("ann@example.com", "/p/abc")).searchParams.get("next")).toBe("/p/abc");
    expect((await linkFor("ann@example.com", "https://evil.example/")).searchParams.has("next")).toBe(false);
  });

  it("rejects a 6th request within 15 minutes, then allows it after the window", async () => {
    for (let i = 0; i < 5; i++) {
      await auth.requestLink({ email: "ann@example.com" });
      advance(MINUTE);
    }
    await expectError(auth.requestLink({ email: "Ann@Example.com" }), "rate_limited", /Try again/);
    expect(mailer.sent).toHaveLength(5);

    advance(11 * MINUTE); // the first request is now more than 15 minutes old
    await expect(auth.requestLink({ email: "ann@example.com" })).resolves.toBeUndefined();
  });

  it("counts the limit per email address", async () => {
    for (let i = 0; i < 5; i++) await auth.requestLink({ email: "ann@example.com" });
    await expect(auth.requestLink({ email: "bob@example.com" })).resolves.toBeUndefined();
  });
});

describe("verifyLink", () => {
  it("signs in with a link used within 15 minutes and creates the account", async () => {
    const link = await linkFor("carol@example.com");
    advance(5 * MINUTE);
    const result = await auth.verifyLink({ token: link.searchParams.get("token") });
    expect(result.user.email).toBe("carol@example.com");
    expect(store.users.size).toBe(1);
    expect(result.sessionToken).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(result.expiresAt.getTime()).toBe(clock + 30 * DAY);
    expect(result.next).toBe("/");
    expect(await auth.getUserBySessionToken(result.sessionToken)).toMatchObject({ email: "carol@example.com" });
  });

  it("treats differently typed emails as one account", async () => {
    const first = await signIn("ann@example.com");
    const second = await signIn(" Ann@Example.COM ");
    expect(second.user.id).toBe(first.user.id);
    expect(store.users.size).toBe(1);
  });

  it("rejects an expired link with an expiry message", async () => {
    const link = await linkFor("ann@example.com");
    advance(20 * MINUTE);
    await expectError(auth.verifyLink({ token: link.searchParams.get("token") }), "validation", /expired/);
  });

  it("rejects a link exactly at 15 minutes", async () => {
    const link = await linkFor("ann@example.com");
    advance(15 * MINUTE);
    await expectError(auth.verifyLink({ token: link.searchParams.get("token") }), "validation", /expired/);
  });

  it("works only once", async () => {
    const token = (await linkFor("ann@example.com")).searchParams.get("token");
    await auth.verifyLink({ token });
    await expectError(auth.verifyLink({ token }), "validation", /no longer valid/);
  });

  it("rejects an unknown or missing token", async () => {
    await expectError(auth.verifyLink({ token: "nope" }), "validation", /no longer valid/);
    await expectError(auth.verifyLink({}), "validation");
    await expectError(auth.verifyLink(null), "validation");
  });

  it("returns a safe next path", async () => {
    const token = (await linkFor("ann@example.com")).searchParams.get("token");
    expect((await auth.verifyLink({ token, next: "/p/abc" })).next).toBe("/p/abc");
    const token2 = (await linkFor("ann@example.com")).searchParams.get("token");
    expect((await auth.verifyLink({ token: token2, next: "//evil.example" })).next).toBe("/");
  });
});

describe("sessions", () => {
  it("are still valid after 29 days and invalid after 31", async () => {
    const { sessionToken } = await signIn("ann@example.com");
    advance(29 * DAY);
    expect(await auth.getUserBySessionToken(sessionToken)).not.toBeNull();
    advance(2 * DAY);
    expect(await auth.getUserBySessionToken(sessionToken)).toBeNull();
  });

  it("returns null for a missing or unknown token", async () => {
    expect(await auth.getUserBySessionToken(undefined)).toBeNull();
    expect(await auth.getUserBySessionToken("")).toBeNull();
    expect(await auth.getUserBySessionToken("nope")).toBeNull();
  });

  it("stores only a hash of the session token", async () => {
    const { sessionToken } = await signIn("ann@example.com");
    expect(store.sessions.has(hashToken(sessionToken))).toBe(true);
    expect(store.sessions.has(sessionToken)).toBe(false);
  });

  it("logout ends only that session", async () => {
    const a = await signIn("ann@example.com");
    const b = await signIn("ann@example.com");
    await auth.logout(a.sessionToken);
    expect(await auth.getUserBySessionToken(a.sessionToken)).toBeNull();
    expect(await auth.getUserBySessionToken(b.sessionToken)).not.toBeNull();
  });

  it("logout without a token does nothing", async () => {
    await expect(auth.logout(undefined)).resolves.toBeUndefined();
  });
});

describe("signInEmail", () => {
  it("includes the link in text and escaped HTML", () => {
    const msg = signInEmail("ann@example.com", "https://meet.example/login/verify?token=a&next=%2F");
    expect(msg.text).toContain("https://meet.example/login/verify?token=a&next=%2F");
    expect(msg.html).toContain('href="https://meet.example/login/verify?token=a&amp;next=%2F"');
    expect(msg.text).toMatch(/15 minutes/);
  });
});
