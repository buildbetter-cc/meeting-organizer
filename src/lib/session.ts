import { cookies } from "next/headers";
import type { UserRecord } from "./auth-types";
import { getAuthService } from "./service";

export const SESSION_COOKIE = "bm_session";

/** Reads one cookie's value from a Cookie header. */
export function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    const value = part.slice(eq + 1).trim();
    try {
      return decodeURIComponent(value) || null;
    } catch {
      return null;
    }
  }
  return null;
}

/** The session token sent with an API request, if any. */
export function readSessionToken(req: Request): string | null {
  return parseCookie(req.headers.get("cookie"), SESSION_COOKIE);
}

const secure = (nodeEnv: string | undefined) => (nodeEnv === "production" ? "; Secure" : "");

/** Set-Cookie value that stores a session token until `expiresAt`. */
export function sessionCookie(
  token: string,
  expiresAt: Date,
  now: Date = new Date(),
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  const maxAge = Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000));
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(nodeEnv)}`;
}

/** Set-Cookie value that removes the session cookie. */
export function clearSessionCookie(nodeEnv: string | undefined = process.env.NODE_ENV): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure(nodeEnv)}`;
}

/** The signed-in user for an API request, or null. */
export async function getRequestUser(req: Request): Promise<UserRecord | null> {
  const token = readSessionToken(req);
  return token ? getAuthService().getUserBySessionToken(token) : null;
}

/** The signed-in user for the page being rendered, or null. For server components only. */
export async function getCurrentUser(): Promise<UserRecord | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? getAuthService().getUserBySessionToken(token) : null;
}
