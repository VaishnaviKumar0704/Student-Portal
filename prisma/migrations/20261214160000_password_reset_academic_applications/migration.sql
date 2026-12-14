ALTER TYPE "PaymentPurpose" ADD VALUE 'ACADEMIC_REQUEST';

CREATE TYPE "AcademicRequestType" AS ENUM ('PHOTOCOPY', 'REVALUATION');
CREATE TYPE "AcademicApplicationStatus" AS ENUM ('PENDING_PAYMENT', 'SUBMITTED', 'UNDER_REVIEW', 'COMPLETED');

CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AcademicApplication" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "resultId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "type" "AcademicRequestType" NOT NULL,
    "status" "AcademicApplicationStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "remark" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AcademicApplication_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "_AcademicApplicationToPayment" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");
CREATE INDEX "PasswordResetToken_userId_expiresAt_idx" ON "PasswordResetToken"("userId", "expiresAt");
CREATE UNIQUE INDEX "AcademicApplication_studentId_courseId_type_key" ON "AcademicApplication"("studentId", "courseId", "type");
CREATE INDEX "AcademicApplication_studentId_status_idx" ON "AcademicApplication"("studentId", "status");
CREATE UNIQUE INDEX "_AcademicApplicationToPayment_AB_unique" ON "_AcademicApplicationToPayment"("A", "B");
CREATE INDEX "_AcademicApplicationToPayment_B_index" ON "_AcademicApplicationToPayment"("B");

ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AcademicApplication" ADD CONSTRAINT "AcademicApplication_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AcademicApplication" ADD CONSTRAINT "AcademicApplication_resultId_fkey" FOREIGN KEY ("resultId") REFERENCES "Result"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AcademicApplication" ADD CONSTRAINT "AcademicApplication_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AcademicApplication" ADD CONSTRAINT "AcademicApplication_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "_AcademicApplicationToPayment" ADD CONSTRAINT "_AcademicApplicationToPayment_A_fkey" FOREIGN KEY ("A") REFERENCES "AcademicApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_AcademicApplicationToPayment" ADD CONSTRAINT "_AcademicApplicationToPayment_B_fkey" FOREIGN KEY ("B") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
