"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loginPath } from "@/lib/auth-paths";
import { sendJson } from "@/lib/api-client";
import { Button } from "./Button";
import { Card } from "./Card";

/**
 * Confirms a sign-in link. Nothing happens until the button is pressed,
 * so email scanners that open the link do not use it up.
 */
export function VerifySignIn({ token, next }: { token: string; next: string }) {
  const router = useRouter();
  const [error, setError] = useState(token ? "" : "This sign-in link is no longer valid. Request a new one.");
  const [submitting, setSubmitting] = useState(false);

  async function confirm() {
    setSubmitting(true);
    try {
      const result = await sendJson<{ next: string }>("/api/auth/verify", "POST", { token, next });
      router.push(result.next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  if (error) {
    return (
      <Card title="Couldn't sign you in">
        <p role="alert" className="m-0 text-body text-danger">{error}</p>
        <div>
          <Button href={loginPath(next)} variant="secondary">Request a new link</Button>
        </div>
      </Card>
    );
  }

  return (
    <Card title="Finish signing in">
      <p className="m-0 text-body text-ink-muted">Press the button to sign in to BetterMeet on this browser.</p>
      <div>
        <Button onClick={confirm} disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </div>
    </Card>
  );
}
