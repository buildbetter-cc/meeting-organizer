// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAuthService, type AuthService } from "@/lib/auth-service";
import { createFakeMailer, createMemoryAuthRepo, linkFrom } from "@/test/memory-auth-repo";

const holder = vi.hoisted(() => ({ auth: undefined as unknown as AuthService }));
vi.mock("@/lib/service", () => ({ getAuthService: () => holder.auth }));

import { POST as requestLink } from "./request-link/route";
import { POST as verify } from "./verify/route";
import { POST as logout } from "./logout/route";

let mailer: ReturnType<typeof createFakeMailer>;
let clock: number;

const post = (body: unknown, cookie?: string) =>
  new Request("http://localhost/api", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: cookie ? { cookie } : {},
  });

beforeEach(() => {
  clock = Date.UTC(2026, 11, 1);
  mailer = createFakeMailer();
  holder.auth = createAuthService(createMemoryAuthRepo().repo, mailer, {
    appUrl: "https://meet.example",
    now: () => new Date(clock),
  });
});

async function tokenFor(email: string) {
  await requestLink(post({ email }));
  return linkFrom(mailer.sent[mailer.sent.length - 1]).searchParams.get("token")!;
}

const cookieValue = (res: Response) => res.headers.get("set-cookie")!.split(";")[0].split("=")[1];

describe("POST /api/auth/request-link", () => {
  it("returns 200 and sends an email", async () => {
    const res = await requestLink(post({ email: "ann@example.com" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(mailer.sent).toHaveLength(1);
  });

  it("returns 400 with a field error for an invalid email", async () => {
    const res = await requestLink(post({ email: "nope" }));
    expect(res.status).toBe(400);
    expect((await res.json()).fields.email).toBeDefined();
  });

  it("returns 400 for malformed JSON", async () => {
    expect((await requestLink(post("{"))).status).toBe(400);
  });

  it("returns 429 after 5 requests in 15 minutes", async () => {
    for (let i = 0; i < 5; i++) await requestLink(post({ email: "ann@example.com" }));
    const res = await requestLink(post({ email: "ann@example.com" }));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/Try again/);
  });
});

describe("POST /api/auth/verify", () => {
  it("signs in, sets the session cookie and returns a safe next", async () => {
    const token = await tokenFor("ann@example.com");
    const res = await verify(post({ token, next: "/p/abc" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ next: "/p/abc" });
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/^bm_session=[A-Za-z0-9_-]+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+/);
    expect(await holder.auth.getUserBySessionToken(cookieValue(res))).toMatchObject({ email: "ann@example.com" });
  });

  it("returns / for an unsafe next", async () => {
    const token = await tokenFor("ann@example.com");
    expect(await (await verify(post({ token, next: "https://evil.example" }))).json()).toEqual({ next: "/" });
  });

  it("returns 400 for an unknown, used or expired token", async () => {
    expect((await verify(post({ token: "nope" }))).status).toBe(400);

    const used = await tokenFor("ann@example.com");
    await verify(post({ token: used }));
    const again = await verify(post({ token: used }));
    expect(again.status).toBe(400);
    expect(again.headers.get("set-cookie")).toBeNull();

    const old = await tokenFor("ann@example.com");
    clock += 20 * 60 * 1000;
    const expired = await verify(post({ token: old }));
    expect(expired.status).toBe(400);
    expect((await expired.json()).error).toMatch(/expired/);
  });
});

describe("POST /api/auth/logout", () => {
  it("ends the session, clears the cookie and redirects home", async () => {
    const res = await verify(post({ token: await tokenFor("ann@example.com") }));
    const session = cookieValue(res);

    const out = await logout(post("", `bm_session=${session}`));
    expect(out.status).toBe(303);
    expect(out.headers.get("location")).toBe("http://localhost/");
    expect(out.headers.get("set-cookie")).toMatch(/^bm_session=; .*Max-Age=0/);
    expect(await holder.auth.getUserBySessionToken(session)).toBeNull();
  });

  it("works when already signed out", async () => {
    expect((await logout(post(""))).status).toBe(303);
  });
});
