import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { resolveCurrentTermName } from "@/lib/student-data";

describe("student current term", () => {
  it("falls back to the latest term with published results when no term dates are active", () => {
    const terms = [
      { name: "Term 1", startsAt: null, endsAt: null },
      { name: "Term 2", startsAt: null, endsAt: null },
      { name: "Term 3", startsAt: null, endsAt: null },
    ];
    assert.equal(resolveCurrentTermName(terms, "Term 3", new Date("2026-12-15T00:00:00Z")), "Term 3");
  });

  it("prefers the programme's date-active term and handles students without results", () => {
    const terms = [
      { name: "Term 2", startsAt: new Date("2026-01-01T00:00:00Z"), endsAt: new Date("2026-12-31T23:59:59Z") },
    ];
    assert.equal(resolveCurrentTermName(terms, "Term 1", new Date("2026-06-01T00:00:00Z")), "Term 2");
    assert.equal(resolveCurrentTermName([{ name: "Term 1", startsAt: null, endsAt: null }], null), "Not set");
  });

  it("looks up the latest published result using the authenticated student's ID and programme", () => {
    const source = readFileSync(resolve(process.cwd(), "src/lib/student-data.ts"), "utf8");
    assert.match(source, /where:\s*\{\s*studentId,\s*publishedAt:\s*\{\s*not:\s*null\s*\},\s*term:\s*\{\s*programmeId\s*\}\s*\}/);
    assert.match(source, /getLatestResultTermName\(student\.id, student\.programmeId\)/);
  });
});
