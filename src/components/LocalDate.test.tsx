import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatDate } from "@/lib/format";
import { LocalDate } from "./LocalDate";

const iso = "2026-11-30T22:30:00.000Z";

describe("LocalDate", () => {
  it("shows the date in the viewer's time zone once rendered in the browser", () => {
    render(<LocalDate iso={iso} />);
    expect(screen.getByText(formatDate(iso))).toHaveAttribute("datetime", iso);
  });

  it("renders the UTC date on the server", () => {
    expect(renderToString(<LocalDate iso={iso} />)).toContain(formatDate(iso, { timeZone: "UTC" }));
  });
});
