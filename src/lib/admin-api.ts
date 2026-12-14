import { getCurrentUser } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";
import { rejectCrossOriginRequest } from "@/lib/csrf";

export function withAdminRoute<Args extends unknown[], Result>(
  handler: (user: { id: string; role: "ADMIN" }, ...args: Args) => Promise<Result> | Result,
) {
  return async (...args: Args): Promise<Result | Response> => {
    const request = args[0] instanceof Request ? args[0] : undefined;
    if (request && ["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      const csrfResponse = rejectCrossOriginRequest(request);
      if (csrfResponse) return csrfResponse;
    }
    let user: Awaited<ReturnType<typeof getCurrentUser>>;
    try {
      user = await requireRole("ADMIN");
    } catch {
      // API callers need JSON status codes rather than the page redirect/forbidden response.
      try {
        const currentUser = await getCurrentUser();
        return Response.json({ error: currentUser ? "Forbidden" : "Unauthorized" }, { status: currentUser ? 403 : 401 });
      } catch {
        return Response.json({ error: "Internal server error." }, { status: 500 });
      }
    }
    try {
      return await handler({ id: user.id, role: "ADMIN" }, ...args);
    } catch {
      return Response.json({ error: "Internal server error." }, { status: 500 });
    }
  };
}
