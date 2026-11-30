import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";
import { SectionHeading } from "@/components/SectionHeading";
import { safeNextPath } from "@/lib/auth-paths";

export const metadata: Metadata = { title: "Sign in · BetterMeet", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return (
    <div className="flex max-w-[640px] flex-col gap-12">
      <SectionHeading
        as="h1"
        eyebrow="Sign in"
        title="Sign in to BetterMeet"
        lead="Signing in is optional. It lets you find your polls and edit your votes from any device."
      />
      <LoginForm next={safeNextPath(next)} />
    </div>
  );
}
