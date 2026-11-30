import { createAuthService, type AuthService } from "@/lib/auth-service";
import { createFakeMailer, createMemoryAuthRepo, linkFrom } from "./memory-auth-repo";

/** An in-memory auth service plus a helper that signs someone in and returns their Cookie header. */
export function createTestAuth() {
  const mailer = createFakeMailer();
  const auth: AuthService = createAuthService(createMemoryAuthRepo().repo, mailer, { appUrl: "http://localhost" });
  async function signIn(email: string): Promise<{ cookie: string; userId: string }> {
    await auth.requestLink({ email });
    const token = linkFrom(mailer.sent[mailer.sent.length - 1]).searchParams.get("token");
    const { sessionToken, user } = await auth.verifyLink({ token });
    return { cookie: `bm_session=${sessionToken}`, userId: user.id };
  }
  return { auth, signIn };
}
