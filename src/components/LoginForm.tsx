"use client";

import { useState, type FormEvent } from "react";
import { ApiError, sendJson } from "@/lib/api-client";
import type { FieldErrors } from "@/lib/errors";
import { LIMITS } from "@/lib/validation";
import { Button } from "./Button";
import { Card } from "./Card";
import { Field, inputBorder, inputClass } from "./Field";

/** Asks for an email address and requests a sign-in link, then tells the person to check their inbox. */
export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError("");
    if (!email.trim()) {
      setErrors({ email: "Enter your email address." });
      return;
    }
    setSubmitting(true);
    try {
      await sendJson("/api/auth/request-link", "POST", { email, next });
      setSentTo(email.trim());
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) setErrors(err.fields);
      else setFormError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sentTo) {
    return (
      <Card title="Check your inbox">
        <p role="status" className="m-0 text-body text-ink">
          We sent a sign-in link to <strong>{sentTo}</strong>. It works once and expires in 15 minutes.
        </p>
        <p className="m-0 text-body-sm text-ink-muted">Can&apos;t find it? Check your spam folder, or try again.</p>
        <div>
          <Button variant="secondary" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card title="Sign in with email">
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Field id="email" label="Email address" error={errors.email}
          hint="We'll email you a link to sign in. No password needed.">
          <input id="email" type="email" className={`${inputClass} ${inputBorder(errors.email)}`} value={email}
            maxLength={LIMITS.email} autoComplete="email" aria-invalid={Boolean(errors.email)}
            onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {formError && <p role="alert" className="m-0 text-body-sm text-danger">{formError}</p>}
        <div>
          <Button type="submit" disabled={submitting}>
            {submitting ? "Sending…" : "Email me a sign-in link"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
