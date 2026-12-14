import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { AcademicRequestType } from "@prisma/client";
import { adminApplicationUpdateSchema, academicApplicationInputSchema, academicRequestFeeCents, buildOwnAcademicApplicationWhere } from "@/lib/academic-applications";
import { buildSessionResultPdfData, generateResultPdf } from "@/lib/result-pdf";
import { completePasswordReset, createPasswordResetToken, GENERIC_RESET_RESPONSE, hashResetToken, isResetTokenActive, requestPasswordReset, RESET_TOKEN_TTL_MS } from "@/lib/password-reset";

describe("session-scoped result PDF", () => {
  it("includes only the authenticated student's result data", () => {
    const student = { id: "student-a", firstName: "Avery", lastName: "North", studentNumber: "NF-A", programme: { name: "Computing" } };
    const results = [
      { studentId: "student-a", course: { code: "CS101", title: "Systems" }, score: { toFixed: () => "88.00" }, grade: "A" },
      { studentId: "student-b", course: { code: "SECRET", title: "Private course" }, score: { toFixed: () => "99.00" }, grade: "A+" },
    ];
    const data = buildSessionResultPdfData("student-a", student, "Term 1", 3.8, results);
    const pdf = generateResultPdf(data).toString("ascii");
    assert.ok(pdf.startsWith("%PDF-1.4"));
    assert.match(pdf, /NF-A/);
    assert.match(pdf, /CS101/);
    assert.doesNotMatch(pdf, /SECRET|NF-B|Private course/);
    assert.throws(() => buildSessionResultPdfData("student-b", student, "Term 1", 3.8, results), /does not match/);
  });
});

describe("password reset tokens", () => {
  it("expires after 30 minutes", () => {
    const created = createPasswordResetToken(1_000);
    assert.equal(created.expiresAt.getTime(), 1_000 + RESET_TOKEN_TTL_MS);
    assert.equal(isResetTokenActive(created.expiresAt, new Date(1_000 + RESET_TOKEN_TTL_MS - 1)), true);
    assert.equal(isResetTokenActive(created.expiresAt, new Date(1_000 + RESET_TOKEN_TTL_MS)), false);
  });

  it("returns the same generic response whether or not an account exists", async () => {
    const known = await requestPasswordReset("NF-1", {
      findUser: async () => ({ id: "user-1" }),
      saveToken: async () => {},
      logLink: () => {},
    }, "https://portal.test", 10);
    const unknown = await requestPasswordReset("missing", {
      findUser: async () => null,
      saveToken: async () => {},
      logLink: () => {},
    }, "https://portal.test", 10);
    assert.equal(known, GENERIC_RESET_RESPONSE);
    assert.equal(unknown, GENERIC_RESET_RESPONSE);
    assert.equal(known, unknown);
  });

  it("persists the hash and logs the raw link only through the development link callback", async () => {
    let saved: { userId: string; tokenHash: string; expiresAt: Date } | undefined;
    let loggedLink = "";
    const message = await requestPasswordReset("NF-1", {
      findUser: async () => ({ id: "user-1" }),
      saveToken: async (userId, tokenHash, expiresAt) => { saved = { userId, tokenHash, expiresAt }; },
      logLink: (link) => { loggedLink = link; },
    }, "http://localhost:3000", 500);
    const token = new URL(loggedLink).searchParams.get("token");
    assert.equal(message, GENERIC_RESET_RESPONSE);
    assert.ok(token);
    assert.equal(saved?.userId, "user-1");
    assert.notEqual(saved?.tokenHash, token);
    assert.equal(saved?.tokenHash, hashResetToken(token!));
    assert.equal(saved?.expiresAt.getTime(), 500 + RESET_TOKEN_TTL_MS);
  });

  it("stores only the token hash and invalidates a token after one use", async () => {
    const created = createPasswordResetToken(100);
    const stored = new Map([[created.tokenHash, { userId: "user-1", expiresAt: created.expiresAt }]]);
    let sessions = ["session-a", "session-b"];
    let auditRecorded = false;
    const atomicReset = async (tokenHash: string, _passwordHash: string, now: Date) => {
      const record = stored.get(tokenHash);
      if (!record || !isResetTokenActive(record.expiresAt, now)) return false;
      stored.delete(tokenHash);
      sessions = [];
      auditRecorded = true;
      return true;
    };
    assert.equal(stored.has(created.token), false);
    assert.equal(stored.has(hashResetToken(created.token)), true);
    assert.equal(await completePasswordReset(created.token, "Strong-Passphrase-42!", atomicReset, new Date(200)), "SUCCESS");
    assert.deepEqual(sessions, []);
    assert.equal(auditRecorded, true);
    assert.equal(await completePasswordReset(created.token, "Strong-Passphrase-42!", atomicReset, new Date(201)), "INVALID_TOKEN");
  });

  it("rejects an expired token without changing the account", async () => {
    const created = createPasswordResetToken(100);
    let applied = false;
    const result = await completePasswordReset(created.token, "Strong-Passphrase-42!", async (tokenHash, _passwordHash, now) => {
      assert.equal(tokenHash, created.tokenHash);
      applied = isResetTokenActive(created.expiresAt, now);
      return applied;
    }, new Date(created.expiresAt.getTime()));
    assert.equal(result, "INVALID_TOKEN");
    assert.equal(applied, false);
  });

  it("ends database sessions and records an audit event in the reset transaction", () => {
    const route = readFileSync(resolve(process.cwd(), "src/app/api/auth/password-reset/confirm/route.ts"), "utf8");
    assert.match(route, /tx\.session\.deleteMany\(\{ where: \{ userId: token\.userId \} \}\)/);
    assert.match(route, /action: "PASSWORD_RESET"/);
  });
});

describe("photocopy and revaluation applications", () => {
  it("ignores client-supplied fees and calculates the fixed server fee by type", () => {
    const parsed = academicApplicationInputSchema.parse({ resultId: "result-a", type: "REVALUATION", amount: 0.01, studentId: "student-b" });
    assert.deepEqual(parsed, { resultId: "result-a", type: "REVALUATION" });
    assert.equal(academicRequestFeeCents(parsed.type), 3500);
    assert.equal(academicRequestFeeCents(AcademicRequestType.PHOTOCOPY), 1000);
  });

  it("prevents student A from looking up student B's application", () => {
    const where = buildOwnAcademicApplicationWhere("application-b", "student-a");
    assert.deepEqual(where, { id: "application-b", studentId: "student-a" });
    assert.notEqual(where.studentId, "student-b");
  });

  it("does not let an admin return a submitted application to unpaid status", () => {
    assert.equal(adminApplicationUpdateSchema.safeParse({ applicationId: "application-a", status: "PENDING_PAYMENT", remark: null }).success, false);
  });
});
