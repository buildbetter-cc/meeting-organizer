import { handle, readJson } from "@/lib/http";
import { getPollService } from "@/lib/service";
import { getRequestUser } from "@/lib/session";

export async function PUT(req: Request, { params }: { params: Promise<{ voteId: string }> }) {
  return handle(async () => {
    const { voteId } = await params;
    const user = await getRequestUser(req);
    await getPollService().updateVote(voteId, await readJson(req), user ? { userId: user.id } : undefined);
    return Response.json({ ok: true });
  });
}
