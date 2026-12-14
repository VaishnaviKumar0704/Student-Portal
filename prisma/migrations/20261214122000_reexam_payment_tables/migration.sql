ALTER TABLE "ReexamRegistration"
ALTER COLUMN "status" SET DEFAULT 'PENDING';

ALTER TABLE "Payment"
ADD COLUMN "receiptNumber" TEXT,
ADD COLUMN "paidAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Payment_receiptNumber_key" ON "Payment"("receiptNumber");

CREATE TABLE "_PaymentToReexamRegistration" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

CREATE UNIQUE INDEX "_PaymentToReexamRegistration_AB_unique"
ON "_PaymentToReexamRegistration"("A", "B");

CREATE INDEX "_PaymentToReexamRegistration_B_index"
ON "_PaymentToReexamRegistration"("B");

INSERT INTO "_PaymentToReexamRegistration" ("A", "B")
SELECT "id", "reexamRegistrationId"
FROM "Payment"
WHERE "reexamRegistrationId" IS NOT NULL;

ALTER TABLE "_PaymentToReexamRegistration"
ADD CONSTRAINT "_PaymentToReexamRegistration_A_fkey"
FOREIGN KEY ("A") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "_PaymentToReexamRegistration"
ADD CONSTRAINT "_PaymentToReexamRegistration_B_fkey"
FOREIGN KEY ("B") REFERENCES "ReexamRegistration"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Payment" DROP CONSTRAINT "Payment_reexamRegistrationId_fkey";
ALTER TABLE "Payment" DROP COLUMN "reexamRegistrationId";
