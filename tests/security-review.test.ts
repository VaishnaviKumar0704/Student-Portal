import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { execFileSync } from "node:child_process";
import { isSameOriginRequest } from "@/lib/csrf";
import { withSafeApiErrors } from "@/lib/safe-api";
import { routeIdSchema, studentResultsQuerySchema } from "@/lib/input-validation";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : /\.tsx?$/.test(entry.name) ? [file] : [];
  });
}

const appRoot = resolve(process.cwd(), "src/app");
const routeFiles = sourceFiles(join(appRoot, "api")).filter((file) => file.endsWith("route.ts"));

describe("security review coverage", () => {
  for (const file of routeFiles) {
    const source = readFileSync(file, "utf8");
    const methods = [...source.matchAll(/export\s+const\s+(GET|POST|PUT|PATCH|DELETE)\s*=|export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(/g)];
    for (const methodMatch of methods) {
      const method = methodMatch[1] ?? methodMatch[2];
      const routeName = file.replace(appRoot, "").replaceAll("\\", "/");
      if (["POST", "PUT", "PATCH", "DELETE"].includes(method ?? "")) {
        it(`${method} ${routeName} checks origin or signed callback`, () => {
          assert.ok(source.includes("rejectCrossOriginRequest") || source.includes("withAdminRoute") || (routeName === "/api/payments/callback/route.ts" && source.includes("processSignedPaymentCallback")));
        });
      }
    }
  }

  it("every admin handler is role-gated, every admin page checks role itself, and no server actions are present", () => {
    for (const file of routeFiles.filter((path) => path.includes(`${join(appRoot, "api", "admin")}`))) {
      const source = readFileSync(file, "utf8");
      const handlers = [...source.matchAll(/export\s+const\s+(GET|POST|PUT|PATCH|DELETE)\s*=\s*([^;\n]+)/g)];
      for (const handler of handlers) assert.match(handler[2] ?? "", /withAdminRoute\s*\(/, file);
    }
    for (const file of sourceFiles(join(appRoot, "admin")).filter((path) => path.endsWith("page.tsx"))) {
      assert.match(readFileSync(file, "utf8"), /requireRole\(["']ADMIN["']\)/, file);
    }
    for (const file of sourceFiles(appRoot)) {
      const source = readFileSync(file, "utf8");
      if (/^["']use server["'];?/m.test(source)) assert.match(source, /requireRole\(["'](?:ADMIN|STUDENT)["']\)/, file);
    }
  });

  it("each protected API route checks a session/role or a signed callback", () => {
    const publicApi = new Set([
      "/api/auth/login/route.ts", "/api/auth/logout/route.ts", "/api/auth/password-reset/route.ts",
      "/api/auth/password-reset/confirm/route.ts", "/api/payments/callback/route.ts",
    ]);
    for (const file of routeFiles) {
      const routeName = file.replace(appRoot, "").replaceAll("\\", "/");
      const source = readFileSync(file, "utf8");
      if (routeName.startsWith("/api/admin/")) assert.match(source, /withAdminRoute\(/, routeName);
      else if (routeName.startsWith("/api/student/")) {
        assert.match(source, /getCurrentUser\(|requireRole\(/, routeName);
        assert.match(source, /requireRole\(["']STUDENT["']\)|UserRole\.STUDENT|role\s*!==\s*["']STUDENT["']/, routeName);
      }
      else if (routeName === "/api/payments/callback/route.ts") assert.match(source, /processSignedPaymentCallback\(/, routeName);
      else if (!publicApi.has(routeName)) {
        assert.match(source, /getCurrentUser\(/, routeName);
        assert.match(source, /UserRole\.STUDENT|role\s*!==\s*["']STUDENT["']/, routeName);
      }
    }
  });

  it("validates all dynamic API path parameters and result/payment query parameters with Zod", () => {
    for (const file of routeFiles.filter((path) => path.includes("["))) assert.match(readFileSync(file, "utf8"), /routeIdSchema\.safeParse/, file);
    assert.equal(routeIdSchema.safeParse("bad/id").success, false);
    assert.equal(studentResultsQuerySchema.safeParse({ term: ["1", "2"] }).success, false);
    assert.equal(studentResultsQuerySchema.safeParse({ term: "2", programme: "all" }).success, true);
    assert.match(readFileSync(resolve(process.cwd(), "src/app/pay/mock/page.tsx"), "utf8"), /paymentIdQuerySchema\.safeParse/);
    assert.match(readFileSync(resolve(process.cwd(), "src/app/api/student/results/pdf/route.ts"), "utf8"), /pdfQuerySchema\.safeParse/);
  });

  it("student pages delegate to session-scoped student data or payment helpers", () => {
    const expected: Record<string, RegExp> = {
      "student/page.tsx": /getStudentDashboardData/,
      "student/profile/page.tsx": /getStudentProfileData/,
      "student/results/page.tsx": /getStudentResults/,
      "student/notices/page.tsx": /getStudentNotices/,
      "student/reexams/page.tsx": /getStudentFailedCourses/,
      "student/tickets/page.tsx": /getMyTickets/,
      "student/tickets/new/page.tsx": /requireRole\(["']STUDENT["']\)/,
      "student/tickets/[ticketId]/page.tsx": /getMyTicket/,
      "student/receipts/[paymentId]/page.tsx": /getOwnPaidReceipt/,
      "pay/mock/page.tsx": /getOwnMockPayment/,
    };
    for (const [relative, pattern] of Object.entries(expected)) assert.match(readFileSync(join(appRoot, relative), "utf8"), pattern, relative);
  });

  it("has cookie flags and server-side expiry and logout invalidation", () => {
    const auth = readFileSync(resolve(process.cwd(), "src/lib/auth.ts"), "utf8");
    assert.match(auth, /httpOnly:\s*true/);
    assert.match(auth, /secure:\s*process\.env\.NODE_ENV\s*===\s*["']production["']/);
    assert.match(auth, /sameSite:\s*["']lax["']/);
    assert.match(auth, /session\.expiresAt\s*<=\s*new Date\(\)/);
    assert.match(auth, /deleteSession[\s\S]*?prisma\.session\.deleteMany/);
    assert.match(readFileSync(resolve(process.cwd(), "src/app/api/auth/logout/route.ts"), "utf8"), /deleteSession\(/);
  });

  it("does not expose payment signing secrets to client bundles", () => {
    for (const file of sourceFiles(resolve(process.cwd(), "src/components"))) {
      const source = readFileSync(file, "utf8");
      assert.doesNotMatch(source, /MOCK_PAYMENT_SECRET|getMockPaymentSecret|signPaymentCallback/);
    }
  });

  it("checks the callback amount against the pending server payment", () => {
    const callback = readFileSync(resolve(process.cwd(), "src/app/api/payments/callback/route.ts"), "utf8");
    assert.match(callback, /Math\.round\(Number\(payment\.amount\)\s*\*\s*100\)\s*!==\s*claims\.amountCents/);
    assert.match(callback, /callbackTokenHash:\s*null/);
  });

  it("sets response security headers in Next config", () => {
    const config = readFileSync(resolve(process.cwd(), "next.config.ts"), "utf8");
    for (const header of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy"]) assert.match(config, new RegExp(header));
    assert.match(config, /nosniff/);
    assert.match(config, /DENY/);
  });

  it("ignores local env files and does not track a real .env", () => {
    const ignore = readFileSync(resolve(process.cwd(), ".gitignore"), "utf8");
    assert.match(ignore, /^\.env\*/m);
    assert.match(ignore, /^!\.env\.example$/m);
    const tracked = execFileSync("git", ["ls-files", "--", ".env", ".env.*"], { encoding: "utf8" }).trim().split(/\r?\n/).filter(Boolean);
    assert.ok(!tracked.includes(".env"));
    assert.ok(tracked.every((path) => path === ".env.example"));
  });

  it("returns generic API errors without serializing exception details", async () => {
    const handler = withSafeApiErrors(async () => { throw new Error("secret SQL stack trace"); });
    const response = await handler();
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: "Internal server error." });
  });

  it("accepts only same-origin browser mutation requests", () => {
    assert.equal(isSameOriginRequest(new Request("https://northfield.test/api/change", { method: "POST", headers: { origin: "https://northfield.test" } })), true);
    assert.equal(isSameOriginRequest(new Request("https://northfield.test/api/change", { method: "POST", headers: { origin: "https://evil.test" } })), false);
    assert.equal(isSameOriginRequest(new Request("https://northfield.test/api/change", { method: "POST" })), false);
  });
});
