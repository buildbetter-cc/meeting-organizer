import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OwnedPollList } from "@/components/OwnedPollList";
import { SectionHeading } from "@/components/SectionHeading";
import { loginPath } from "@/lib/auth-paths";
import { getPollService } from "@/lib/service";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "My polls · BetterMeet",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function MyPollsPage() {
  const user = await getCurrentUser();
  if (!user) redirect(loginPath("/my"));
  const polls = await getPollService().listOwnedPolls(user.id);
  return (
    <div className="flex flex-col gap-12">
      <SectionHeading
        as="h1"
        eyebrow="My polls"
        title="Your polls"
        lead="Polls you created while signed in. Keep admin links private: anyone with one can pick the final time."
      />
      <OwnedPollList polls={polls} />
    </div>
  );
}
