import { handle, readJson } from "@/lib/http";
import { getPollService } from "@/lib/service";
import { getRequestUser } from "@/lib/session";

export async function POST(req: Request) {
  return handle(async () => {
    const user = await getRequestUser(req);
    const result = await getPollService().createPoll(await readJson(req), user ? { userId: user.id } : undefined);
    return Response.json(result, { status: 201 });
  });
}
