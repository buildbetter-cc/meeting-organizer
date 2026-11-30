/**
 * Returns `next` if it is a path within BetterMeet, otherwise "/".
 * Rejects absolute URLs and protocol-relative paths such as "//evil.example" or "/\evil.example".
 */
export function safeNextPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  if (next.startsWith("//") || next.startsWith("/\\")) return "/";
  if (/[\u0000-\u001f]/.test(next)) return "/";
  return next;
}

/** The sign-in page URL that returns to `next` afterwards. */
export function loginPath(next: string): string {
  const safe = safeNextPath(next);
  return safe === "/" ? "/login" : `/login?next=${encodeURIComponent(safe)}`;
}
