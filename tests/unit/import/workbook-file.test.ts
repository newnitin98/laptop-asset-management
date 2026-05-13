import { describe, expect, it } from "vitest";

import { computeWorkbookHash } from "@/lib/import/workbook-file";

describe("computeWorkbookHash", () => {
  it("returns a stable sha256 hash for workbook bytes", () => {
    const hash = computeWorkbookHash(Buffer.from("itam-workbook"));

    expect(hash).toBe("c1d6062a79987bbfcc6b75b0ff56b1beef13598c5ff143cc409991e47b1bd82f");
  });
});
