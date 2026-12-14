export type AuthRole = "ADMIN" | "STUDENT";
export type AuthPrincipal = { id: string; role: AuthRole };

export class ForbiddenError extends Error {
  readonly status = 403;

  constructor() {
    super("Forbidden");
    this.name = "ForbiddenError";
  }
}

export function assertRole(user: AuthPrincipal, requiredRole: AuthRole): void {
  if (user.role !== requiredRole) throw new ForbiddenError();
}

export function createRoleHandler<Args extends unknown[], Result>(
  requiredRole: AuthRole,
  getUser: () => Promise<AuthPrincipal | null>,
  handler: (user: AuthPrincipal, ...args: Args) => Promise<Result> | Result,
) {
  return async (...args: Args): Promise<Result | Response> => {
    const user = await getUser();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
    try {
      assertRole(user, requiredRole);
    } catch (error) {
      if (error instanceof ForbiddenError) {
        return Response.json({ error: "Forbidden" }, { status: error.status });
      }
      throw error;
    }
    return handler(user, ...args);
  };
}
