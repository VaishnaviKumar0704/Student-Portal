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
import { buildPendingReexamPaymentData, canRetryReexamPayment, planReexamRegistration, reexamRegistrationLabel } from "@/lib/reexam-registration";
import { canCancelReexamRegistration, canContinueReexamPayment } from "@/lib/reexam-registration";
import { buildOwnPendingRegistrationWhere, buildOwnRegistrationWhere, buildPendingPaymentForRegistrationWhere } from "@/lib/reexam-queries";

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
    const token = signPaymentCallback({ paymentId: "payment-one", outcome: "PAID", amountCents: 2500, expiresAt: 20_000 }, secret);
    const [payload, signature] = token.split(".");
    const tampered = `${payload}.${signature === "bad" ? "worse" : "bad"}`;
    assert.equal(verifyPaymentCallback(tampered, secret, 10_000), null);
  });

  it("does not apply a replayed callback a second time", async () => {
    const now = 10_000;
    const token = signPaymentCallback({ paymentId: "payment-one", outcome: "PAID", amountCents: 2500, expiresAt: 20_000 }, secret);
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

  it("rejects a signed callback when its amount does not match the server payment", async () => {
    const token = signPaymentCallback({ paymentId: "payment-one", outcome: "PAID", amountCents: 100, expiresAt: 20_000 }, secret);
    const result = await processSignedPaymentCallback(token, secret, async () => "AMOUNT_MISMATCH", 10_000);
    assert.equal(result.kind, "AMOUNT_MISMATCH");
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

describe("re-exam registration retry and duplicate rules", () => {
  it("reopens a failed registration and allows a fresh one-course payment retry", () => {
    assert.equal(planReexamRegistration("PAYMENT_FAILED"), "REOPEN_FAILED");
    assert.equal(canRetryReexamPayment("PAYMENT_FAILED"), true);
    assert.equal(reexamRegistrationLabel("PAYMENT_FAILED"), "Payment failed");
    const retryPayment = buildPendingReexamPaymentData("student-a", ["registration-a"], 1);
    assert.equal(retryPayment.status, "PENDING");
    assert.equal(retryPayment.amount, 25);
    assert.deepEqual(retryPayment.registrations.connect, [{ id: "registration-a" }]);
  });

  it("blocks another registration after the original registration is paid", () => {
    assert.equal(planReexamRegistration("CONFIRMED"), "BLOCK");
    assert.equal(canRetryReexamPayment("CONFIRMED"), false);
    assert.equal(reexamRegistrationLabel("CONFIRMED"), "Registered");
  });
});

describe("pending re-exam actions", () => {
  it("continues only through the student's existing pending payment", () => {
    const registrationWhere = buildOwnRegistrationWhere("registration-a", "student-a");
    const paymentWhere = buildPendingPaymentForRegistrationWhere("registration-a", "student-a");
    assert.equal(canContinueReexamPayment("PENDING"), true);
    assert.equal(registrationWhere.studentId, "student-a");
    assert.equal(paymentWhere.studentId, "student-a");
    assert.equal(paymentWhere.status, "PENDING");
    assert.deepEqual(paymentWhere.registrations, {
      some: { id: "registration-a", studentId: "student-a", status: "PENDING" },
    });
  });

  it("allows cancel only while the registration is pending", () => {
    const where = buildOwnPendingRegistrationWhere("registration-a", "student-a");
    assert.equal(canCancelReexamRegistration("PENDING"), true);
    assert.equal(where.studentId, "student-a");
    assert.equal(where.status, "PENDING");
    assert.equal(reexamRegistrationLabel("CANCELLED"), "Available");
  });

  it("scopes both continue and cancel to the session student, not another student's registration", () => {
    const continueWhere = buildPendingPaymentForRegistrationWhere("registration-b", "student-a");
    const cancelWhere = buildOwnPendingRegistrationWhere("registration-b", "student-a");
    assert.equal(continueWhere.studentId, "student-a");
    assert.equal(cancelWhere.studentId, "student-a");
    assert.notEqual(continueWhere.studentId, "student-b");
    assert.notEqual(cancelWhere.studentId, "student-b");
  });

  it("does not allow cancelling a paid and confirmed registration", () => {
    assert.equal(canCancelReexamRegistration("CONFIRMED"), false);
    assert.equal(canCancelReexamRegistration("REGISTERED"), false);
    assert.equal(canCancelReexamRegistration("PENDING", true), false);
  });
});
