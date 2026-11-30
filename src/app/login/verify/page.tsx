import type { Metadata } from "next";
import { SectionHeading } from "@/components/SectionHeading";
import { VerifySignIn } from "@/components/VerifySignIn";
import { safeNextPath } from "@/lib/auth-paths";

export const metadata: Metadata = {
  title: "Sign in · BetterMeet",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { searchParams: Promise<{ token?: string; next?: string }> };

export default async function VerifyPage({ searchParams }: Props) {
  const { token, next } = await searchParams;
  return (
    <div className="flex max-w-[640px] flex-col gap-12">
      <SectionHeading as="h1" eyebrow="Sign in" title="Sign in to BetterMeet" />
      <VerifySignIn token={typeof token === "string" ? token : ""} next={safeNextPath(next)} />
    </div>
  );
}
