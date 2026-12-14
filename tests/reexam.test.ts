import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateReexamAmountCents,
  parseReexamSelection,
  processSignedPaymentCallback,
  signPaymentCallback,
  verifyPaymentCallback,
} from "@/lib/reexam-payment";
import { buildOwnReceiptWhere } from "@/lib/reexam-queries";

const secret = "test-only-secret-with-at-least-32-characters";

describe("re-exam amount calculation", () => {
  it("ignores a client-supplied amount and calculates the fee from selected courses", () => {
    const input = { resultIds: ["result-one", "result-two"], amount: "0.01", studentId: "another-student" };
    const parsed = parseReexamSelection(input);
    assert.equal(parsed.success, true);
    if (!parsed.success) return;
    assert.deepEqual(parsed.data, { resultIds: ["result-one", "result-two"] });
    assert.equal(calculateReexamAmountCents(parsed.data.resultIds.length), 5000);
  });
});

describe("signed payment callbacks", () => {
  it("rejects a bad signature", () => {
    const token = signPaymentCallback({ paymentId: "payment-one", outcome: "PAID", expiresAt: 20_000 }, secret);
    const [payload, signature] = token.split(".");
    const tampered = `${payload}.${signature === "bad" ? "worse" : "bad"}`;
    assert.equal(verifyPaymentCallback(tampered, secret, 10_000), null);
  });

  it("does not apply a replayed callback a second time", async () => {
    const now = 10_000;
    const token = signPaymentCallback({ paymentId: "payment-one", outcome: "PAID", expiresAt: 20_000 }, secret);
    let status = "PENDING";
    let writes = 0;
    const applyIfPending = async () => {
      if (status !== "PENDING") return false;
      status = "PAID";
      writes += 1;
      return true;
    };

    const first = await processSignedPaymentCallback(token, secret, applyIfPending, now);
    const replay = await processSignedPaymentCallback(token, secret, applyIfPending, now);
    assert.equal(first.kind, "APPLIED");
    assert.equal(replay.kind, "IGNORED");
    assert.equal(status, "PAID");
    assert.equal(writes, 1);
  });
});

describe("receipt ownership", () => {
  it("scopes receipt lookup to the logged-in student even when another payment ID is requested", () => {
    const where = buildOwnReceiptWhere("payment-student-b", "student-a");
    assert.equal(where.id, "payment-student-b");
    assert.equal(where.studentId, "student-a");
    assert.notEqual(where.studentId, "student-b");
    assert.equal(where.status, "PAID");
  });
});
