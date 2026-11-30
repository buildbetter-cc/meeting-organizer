"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { loginPath } from "@/lib/auth-paths";
import { buttonClass } from "./Button";

/** "Sign in" link that returns to the current page afterwards. */
export function SignInLink() {
  const pathname = usePathname() ?? "/";
  const href = pathname.startsWith("/login") ? "/login" : loginPath(pathname);
  return (
    <Link href={href} className={buttonClass("ghost")}>
      Sign in
    </Link>
  );
}
