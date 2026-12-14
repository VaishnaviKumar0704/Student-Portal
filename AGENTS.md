# Project: Student Portal (original design, no copied branding/text/assets)

## Stack
Next.js App Router, TypeScript (strict), Prisma + Postgres, Zod, Tailwind.

## Rules
- Auth and role checks are enforced SERVER-SIDE on every route handler,
  server action, and page. Never rely on hiding UI.
- Students can only read/write their own data (check studentId from session,
  never from request body).
- Passwords hashed with bcrypt. Session cookie: httpOnly, secure, sameSite=lax.
- Validate all input with Zod. No raw SQL string concatenation.
- Rate-limit login. Generic error messages on login failure.
- Payment: mock gateway only. Payment status changes only via a server-side
  callback with a signed token, never from client-side state.
- Each change: run lint + typecheck + tests before finishing.
- Keep commits small, one feature per commit.
- Branding: neutral fictional university "Northfield University". Do not use
  any real university's name, logo, colors, or wording.

## Structure
app/(student)/..., app/(admin)/..., app/api/..., lib/auth.ts, lib/rbac.ts,
prisma/schema.prisma, prisma/seed.ts