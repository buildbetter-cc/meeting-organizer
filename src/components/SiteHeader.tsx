import Image from "next/image";
import Link from "next/link";
import { buttonClass } from "./Button";
import { SignInLink } from "./SignInLink";

type Props = { user?: { email: string } | null };

export function SiteHeader({ user = null }: Props) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-[72px] w-full max-w-page items-center justify-between gap-4 px-6 md:gap-8 md:px-8">
        <Link href="/" className="flex items-center gap-3 rounded-sm text-ink no-underline">
          <Image src="/buildbetter-mark.png" alt="" width={21} height={28} priority />
          <span className="font-display text-[22px] font-bold leading-none">BetterMeet</span>
          <span className="hidden text-body-sm text-ink-muted sm:inline">by buildbetter</span>
        </Link>
        <nav aria-label="Account" className="flex min-w-0 items-center gap-2 md:gap-4">
          {user ? (
            <>
              <span className="hidden max-w-[220px] truncate text-body-sm text-ink-muted lg:inline" title={user.email}>
                {user.email}
              </span>
              <Link href="/my" className={buttonClass("ghost")}>
                My polls
              </Link>
              <form action="/api/auth/logout" method="post">
                <button type="submit" className={buttonClass("ghost")}>
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <SignInLink />
          )}
          <Link href="/" className={buttonClass("secondary")}>
            New poll
          </Link>
        </nav>
      </div>
    </header>
  );
}
