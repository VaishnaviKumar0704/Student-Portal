import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { ResultStatus } from "@prisma/client";
import { getSeededResultValues } from "../prisma/demo-seed-values";

describe("demo reset safety and seeded failures", () => {
  it("refuses to run without --confirm before attempting database access", () => {
    const result = spawnSync(process.execPath, [
      resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs"),
      resolve(process.cwd(), "prisma/demo-reset.ts"),
    ], { cwd: process.cwd(), encoding: "utf8", timeout: 15_000 });

    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /Refusing to reset demo data without the explicit --confirm flag/);
    assert.doesNotMatch(`${result.stdout}\n${result.stderr}`, /Target database host:/);
  });

  it("seeds two Term 1 failures for NF-001, NF-002, and NF-003 only", () => {
    for (const studentIndex of [0, 1, 2]) {
      assert.equal(getSeededResultValues(studentIndex, 1, 0).status, ResultStatus.FAIL);
      assert.equal(getSeededResultValues(studentIndex, 1, 2).status, ResultStatus.FAIL);
      assert.equal(getSeededResultValues(studentIndex, 1, 1).status, ResultStatus.PASS);
    }
    assert.equal(getSeededResultValues(3, 1, 0).status, ResultStatus.PASS);
    assert.equal(getSeededResultValues(0, 2, 0).status, ResultStatus.PASS);
  });
});
