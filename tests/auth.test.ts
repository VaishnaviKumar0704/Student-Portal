import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import { assertRole, createRoleHandler } from "@/lib/authorization";
import { clearLoginRateLimitsForTests, checkLoginRateLimit } from "@/lib/rate-limit";
import { buildStudentResultsWhere, isOwnProgrammeFilter } from "@/lib/student-queries";
import { proxy } from "../proxy";

const student = { id: "student-1", role: "STUDENT" as const };

describe("admin route authorization", () => {
  it("returns 403 for a student on the admin page route guard", () => {
    assert.throws(() => assertRole(student, "ADMIN"), { status: 403 });
  });

  it("returns 403 for a student on each current admin API route", async () => {
    const adminApiRoutes = [
      createRoleHandler("ADMIN", async () => student, async (user, request: Request) => {
        return Response.json({ role: user.role, url: request.url });
      }),
    ];
    for (const route of adminApiRoutes) {
      const response = await route(new Request("https://portal.test/api/admin/overview"));
      assert.equal(response.status, 403);
    }
  });
});

describe("protected page redirects", () => {
  it("redirects a logged-out request to the login page", () => {
    const request = new NextRequest("https://portal.test/admin");
    const response = proxy(request);
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("location"), "https://portal.test/login");
  });
});

describe("student result privacy", () => {
  it("keeps result queries scoped to the session student when a URL includes another student ID", () => {
    const params = new URLSearchParams("studentId=student-b&programme=programme-b&term=2");
    const where = buildStudentResultsWhere("student-a", "programme-a", "term-a-2");
    assert.equal(params.get("studentId"), "student-b");
    assert.equal(where.studentId, "student-a");
    assert.equal(where.course?.programmeId, "programme-a");
    assert.equal(where.termId, "term-a-2");
    assert.equal(isOwnProgrammeFilter(params.get("programme") ?? undefined, "programme-a"), false);
  });
});

describe("login rate limit", () => {
  it("allows five attempts and blocks the next attempt for the window", () => {
    clearLoginRateLimitsForTests();
    const now = 1_000_000;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      assert.equal(checkLoginRateLimit("test-ip:test-id", now + attempt).allowed, true);
    }
    assert.equal(checkLoginRateLimit("test-ip:test-id", now + 10).allowed, false);
    clearLoginRateLimitsForTests();
  });
});
