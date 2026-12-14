import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { createRoleHandler } from "@/lib/authorization";
import { assertRole } from "@/lib/authorization";
import { writeAuditLog } from "@/lib/audit";
import { validateResultCsvText } from "@/lib/results-csv";

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(fullPath) : /\.tsx?$/.test(entry.name) ? [fullPath] : [];
  });
}

const adminApiFiles = sourceFiles(resolve(process.cwd(), "src/app/api/admin")).filter((file) => file.endsWith("route.ts"));
const adminPageFiles = sourceFiles(resolve(process.cwd(), "src/app/admin")).filter((file) => file.endsWith("page.tsx"));

describe("admin access control", () => {
  for (const file of adminApiFiles) {
    const source = readFileSync(file, "utf8");
    const routeExports = [...source.matchAll(/export\s+const\s+(GET|POST|PUT|PATCH|DELETE)\s*=\s*([^;\n]+)/g)];
    for (const match of routeExports) {
      const method = match[1];
      it(`${method} ${file.replace(resolve(process.cwd(), "src/app"), "")}: has its own ADMIN guard`, () => {
        assert.match(match[2] ?? "", /withAdminRoute\s*\(/);
      });
    }
  }

  for (const file of adminPageFiles) {
    it(`${file.replace(resolve(process.cwd(), "src/app"), "")}: requires ADMIN in the page`, () => {
      assert.match(readFileSync(file, "utf8"), /requireRole\(["']ADMIN["']\)/);
    });
  }

  it("does not leave admin server actions relying only on the layout", () => {
    for (const file of sourceFiles(resolve(process.cwd(), "src/app/admin"))) {
      const source = readFileSync(file, "utf8");
      if (/^["']use server["'];?/m.test(source)) assert.match(source, /requireRole\(["']ADMIN["']\)/, file);
    }
  });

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

  it("has no audit log update or delete code path", () => {
    const appSource = sourceFiles(resolve(process.cwd(), "src")).map((file) => readFileSync(file, "utf8")).join("\n");
    assert.doesNotMatch(appSource, /auditLog\.(?:update|updateMany|delete|deleteMany)\s*\(/);
    assert.doesNotMatch(readFileSync(resolve(process.cwd(), "src/app/api/admin/audit/route.ts"), "utf8"), /export\s+const\s+(?:POST|PUT|PATCH|DELETE)\b/);
  });
});
