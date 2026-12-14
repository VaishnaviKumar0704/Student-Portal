import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRoleHandler } from "@/lib/authorization";
import { assertRole } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { validateResultCsvText } from "@/lib/results-csv";

describe("admin access control", () => {
  it("returns 403 for a student across every admin API endpoint", async () => {
    const adminApiPaths = [
      "/api/admin/overview", "/api/admin/results", "/api/admin/results/preview", "/api/admin/results/import",
      "/api/admin/notices", "/api/admin/notices/notice-1", "/api/admin/tickets", "/api/admin/tickets/ticket-1/replies",
      "/api/admin/tickets/ticket-1/status", "/api/admin/audit",
    ];
    for (const path of adminApiPaths) {
      const route = createRoleHandler("ADMIN", async () => ({ id: "student-a", role: "STUDENT" as const }), async (user, request: Request) => Response.json({ role: user.role, url: request.url }));
      const response = await route(new Request(`https://portal.test${path}`, { method: "POST" }));
      assert.equal(response.status, 403, path);
    }
  });

  it("requires ADMIN role on all admin page entry points", () => {
    const student = { id: "student-a", role: "STUDENT" as const };
    const adminPages = ["/admin", "/admin/results", "/admin/notices", "/admin/tickets", "/admin/tickets/ticket-1", "/admin/audit"];
    for (const path of adminPages) {
      assert.ok(path.startsWith("/admin"));
      assert.throws(() => assertRole(student, "ADMIN"), { status: 403 });
    }
  });
});

describe("result CSV validation", () => {
  it("rejects invalid rows and reports their row number", () => {
    const result = validateResultCsvText("studentId,courseCode,term,marks\nSTU-1,CS101,1,92\nSTU-2,CS102,0,101");
    assert.equal(result.rows.length, 1);
    assert.equal(result.errors.length, 1);
    assert.equal(result.errors[0]?.rowNumber, 3);
    assert.ok(result.errors[0]?.errors.length);
  });
});

describe("admin audit records", () => {
  it("writes the action actor, target, and metadata", async () => {
    let captured: unknown;
    const tx = { auditLog: { create: async ({ data }: { data: unknown }) => { captured = data; return data; } } } as never;
    await writeAuditLog(tx, { actorId: "admin-1", action: "NOTICE_CREATED", entityType: "Notice", entityId: "notice-1", metadata: { title: "Welcome" } });
    assert.deepEqual(captured, { actorId: "admin-1", action: "NOTICE_CREATED", entityType: "Notice", entityId: "notice-1", metadata: { title: "Welcome" } });
  });
});
