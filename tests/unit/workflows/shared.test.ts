import { describe, expect, it } from "vitest";

import { parseDateInput } from "@/lib/workflows/shared";

describe("parseDateInput", () => {
  it("keeps date-only values on the same calendar day", () => {
    const parsed = parseDateInput("2026-05-08");

    expect(parsed?.toISOString()).toBe("2026-05-08T12:00:00.000Z");
  });

  it("returns undefined for empty values", () => {
    expect(parseDateInput()).toBeUndefined();
    expect(parseDateInput(null)).toBeUndefined();
  });
});
