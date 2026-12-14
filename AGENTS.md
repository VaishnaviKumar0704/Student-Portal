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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
