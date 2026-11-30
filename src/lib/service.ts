import { createAuthService, type AuthService } from "./auth-service";
import { prisma } from "./db";
import { appUrlFromEnv, mailerFromEnv } from "./mailer";
import { createPollService, type PollService } from "./poll-service";
import { createPrismaAuthRepo } from "./prisma-auth-repo";
import { createPrismaRepo } from "./prisma-repo";

let service: PollService | undefined;
let authService: AuthService | undefined;

/** The poll service wired to the Prisma database. */
export function getPollService(): PollService {
  service ??= createPollService(createPrismaRepo(prisma));
  return service;
}

/** The auth service wired to the Prisma database and the configured mailer. Throws if production config is missing. */
export function getAuthService(): AuthService {
  authService ??= createAuthService(createPrismaAuthRepo(prisma), mailerFromEnv(), { appUrl: appUrlFromEnv() });
  return authService;
}
