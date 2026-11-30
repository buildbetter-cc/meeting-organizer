import type { MailMessage, Mailer } from "./auth-types";

type Env = Record<string, string | undefined>;

/** Sends email through the Resend HTTP API. */
export function createResendMailer(apiKey: string, from: string, fetchFn: typeof fetch = fetch): Mailer {
  return {
    async send(message: MailMessage) {
      const res = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      });
      if (!res.ok) {
        const reason = await resendErrorReason(res);
        throw new Error(`Resend rejected the email (HTTP ${res.status})${reason ? `: ${reason}` : "."}`);
      }
    },
  };
}

const MAX_REASON_LENGTH = 300;

/**
 * Resend's explanation for a failed request, such as "The example.com domain is not verified".
 * Uses the JSON `message` field when present, otherwise the raw body. Returns "" if there is none.
 */
export async function resendErrorReason(res: Response): Promise<string> {
  let text: string;
  try {
    text = (await res.text()).trim();
  } catch {
    return "";
  }
  if (!text) return "";
  let reason = text;
  try {
    const body = JSON.parse(text) as { message?: unknown } | null;
    if (body && typeof body === "object") {
      if (typeof body.message === "string" && body.message.trim()) reason = body.message.trim();
      else if (Object.keys(body).length === 0) return "";
    }
  } catch {
    // Not JSON: use the raw body.
  }
  reason = reason.replace(/\s+/g, " ");
  return reason.length > MAX_REASON_LENGTH ? `${reason.slice(0, MAX_REASON_LENGTH)}…` : reason;
}

/** Prints emails to the server console. Used in local development when no Resend key is set. */
export function createConsoleMailer(log: (msg: string) => void = console.log): Mailer {
  return {
    async send(message: MailMessage) {
      log(`\n[BetterMeet email] To: ${message.to}\nSubject: ${message.subject}\n\n${message.text}\n`);
    },
  };
}

/** Picks the mailer from environment variables. Production must have Resend configured. */
export function mailerFromEnv(env: Env = process.env): Mailer {
  if (env.RESEND_API_KEY) {
    if (!env.EMAIL_FROM) throw new Error("EMAIL_FROM must be set when RESEND_API_KEY is set.");
    return createResendMailer(env.RESEND_API_KEY, env.EMAIL_FROM);
  }
  if (env.NODE_ENV === "production") throw new Error("RESEND_API_KEY must be set in production.");
  return createConsoleMailer();
}

/** The base URL for links in emails. Never taken from the request's Host header. */
export function appUrlFromEnv(env: Env = process.env): string {
  if (env.APP_URL) return env.APP_URL;
  if (env.NODE_ENV === "production") throw new Error("APP_URL must be set in production.");
  return "http://localhost:3000";
}
