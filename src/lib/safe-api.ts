export function withSafeApiErrors<Args extends unknown[]>(handler: (...args: Args) => Response | Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch {
      return Response.json({ error: "Internal server error." }, { status: 500 });
    }
  };
}
