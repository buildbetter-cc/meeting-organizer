export type ServiceErrorCode =
  | "validation"
  | "unauthorized"
  | "not_found"
  | "forbidden"
  | "closed"
  | "conflict"
  | "rate_limited";

/** Shown when a signed-in person votes twice in the same poll. */
export const ALREADY_VOTED = "You've already voted in this poll. Edit your vote instead.";

export type FieldErrors = Record<string, string>;

export class ServiceError extends Error {
  constructor(
    public readonly code: ServiceErrorCode,
    message: string,
    public readonly fields: FieldErrors = {},
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

const STATUS: Record<ServiceErrorCode, number> = {
  validation: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  closed: 409,
  conflict: 409,
  rate_limited: 429,
};

export function httpStatusFor(code: ServiceErrorCode): number {
  return STATUS[code];
}
