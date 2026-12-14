import { getCurrentUser } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";

export function withAdminRoute<Args extends unknown[], Result>(
  handler: (user: { id: string; role: "ADMIN" }, ...args: Args) => Promise<Result> | Result,
) {
  return async (...args: Args): Promise<Result | Response> => {
    let user: Awaited<ReturnType<typeof getCurrentUser>>;
    try {
      user = await requireRole("ADMIN");
    } catch {
      // API callers need JSON status codes rather than the page redirect/forbidden response.
      const currentUser = await getCurrentUser();
      return Response.json({ error: currentUser ? "Forbidden" : "Unauthorized" }, { status: currentUser ? 403 : 401 });
    }
    return handler({ id: user.id, role: "ADMIN" }, ...args);
  };
}
