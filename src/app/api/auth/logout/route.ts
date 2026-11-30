import { handle } from "@/lib/http";
import { getAuthService } from "@/lib/service";
import { clearSessionCookie, readSessionToken } from "@/lib/session";

/** Ends this browser's session. Posted by the header's sign-out form, so it redirects home. */
export async function POST(req: Request) {
  return handle(async () => {
    await getAuthService().logout(readSessionToken(req));
    return new Response(null, {
      status: 303,
      headers: { Location: new URL("/", req.url).toString(), "Set-Cookie": clearSessionCookie() },
    });
  });
}
