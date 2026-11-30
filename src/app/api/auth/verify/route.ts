import { handle, readJson } from "@/lib/http";
import { getAuthService } from "@/lib/service";
import { sessionCookie } from "@/lib/session";

export async function POST(req: Request) {
  return handle(async () => {
    const { sessionToken, expiresAt, next } = await getAuthService().verifyLink(await readJson(req));
    return Response.json({ next }, { headers: { "Set-Cookie": sessionCookie(sessionToken, expiresAt) } });
  });
}
