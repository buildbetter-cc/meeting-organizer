"use client";

import { formatDate } from "@/lib/format";
import { useIsClient } from "@/lib/use-is-client";

/**
 * A date in the viewer's time zone. The server does not know the viewer's zone,
 * so it renders the UTC date until the page hydrates.
 */
export function LocalDate({ iso }: { iso: string }) {
  const isClient = useIsClient();
  return <time dateTime={iso}>{formatDate(iso, isClient ? {} : { timeZone: "UTC" })}</time>;
}
