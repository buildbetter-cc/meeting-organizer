import { ServiceError } from "@/lib/errors";
import { handle } from "@/lib/http";
import { getPollService } from "@/lib/service";
import { getRequestUser } from "@/lib/session";

/** The signed-in person's polls, with admin tokens. */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await getRequestUser(req);
    if (!user) throw new ServiceError("unauthorized", "Sign in to see your polls.");
    return Response.json({ polls: await getPollService().listOwnedPolls(user.id) });
  });
}
