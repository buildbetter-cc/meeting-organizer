import { handle, readJson } from "@/lib/http";
import { getPollService } from "@/lib/service";
import { getRequestUser } from "@/lib/session";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const user = await getRequestUser(req);
    const result = await getPollService().castVote(id, await readJson(req), user ? { userId: user.id } : undefined);
    return Response.json(result, { status: 201 });
  });
}
