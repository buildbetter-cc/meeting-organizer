import { handle, readJson } from "@/lib/http";
import { getAuthService } from "@/lib/service";

export async function POST(req: Request) {
  return handle(async () => {
    await getAuthService().requestLink(await readJson(req));
    return Response.json({ ok: true });
  });
}
