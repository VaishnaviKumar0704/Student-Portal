# Security review

## Route and page inventory

There are no Next.js server actions (`"use server"`) in this application.

### API route handlers

- Admin, each behind `withAdminRoute` (session plus `ADMIN` role): `GET/PATCH /api/admin/applications`; `GET /api/admin/audit`; `GET/POST /api/admin/notices`; `PATCH/DELETE /api/admin/notices/[noticeId]`; `GET /api/admin/overview`; `POST /api/admin/results`, `/api/admin/results/import`, and `/api/admin/results/preview`; `GET /api/admin/tickets`; `POST /api/admin/tickets/[ticketId]/replies`; `PATCH /api/admin/tickets/[ticketId]/status`.
- Student, each checks a `STUDENT` session and derives ownership from its session record: `GET /api/student/academic-applications/[applicationId]`; `POST /api/student/academic-applications`; `GET /api/student/results/pdf`; `POST /api/student/tickets`; `POST /api/student/tickets/[ticketId]/replies`; `POST /api/reexams`; `POST /api/reexams/[registrationId]/cancel`, `/continue`, and `/retry`; `POST /api/mock-gateway`.
- Authentication and reset endpoints: `POST /api/auth/login` is public and rate-limited; `POST /api/auth/logout` deletes the presented session and clears its cookie; `POST /api/auth/password-reset` and `/api/auth/password-reset/confirm` are public token flows, rate-limited, and return generic account lookup responses.
- `POST /api/payments/callback` is intentionally sessionless. The callback requires a valid HMAC token, checks its signed amount against the stored amount, updates only a pending payment, and records the token hash to prevent replay.

### Pages

- Public: `/`, `/login`, `/forgot-password`, `/reset-password`, and `/forbidden`. Login redirects already-authenticated users; reset completion requires a valid reset token.
- Student: `/student`, `/student/profile`, `/student/results`, `/student/reexams`, `/student/notices`, `/student/tickets`, `/student/tickets/new`, `/student/tickets/[ticketId]`, `/student/receipts/[paymentId]`, and `/pay/mock`. Student pages check the role themselves or use a data helper that does; result, ticket, receipt, payment, and application reads are scoped to the session student.
- Admin: `/admin`, `/admin/applications`, `/admin/audit`, `/admin/notices`, `/admin/results`, `/admin/tickets`, and `/admin/tickets/[ticketId]`. Every admin page calls `requireRole("ADMIN")` itself in addition to the protected layout.
- Error fallbacks: `/error`, `/global-error`, `/student/error`, and `/admin/error` render generic messages and do not expose exception details.

## Protections

- The session cookie is `httpOnly`, `sameSite=lax`, and `secure` in production. It contains a random token; the database stores its SHA-256 hash. Session expiry is checked against the database on every authenticated request. Logout deletes the database session and expires the cookie.
- Every browser state-changing route checks that `Origin` exactly matches the request origin. The payment callback instead uses its signed, short-lived HMAC token because it is called server-to-server.
- Request bodies, dynamic route IDs, and query parameters are validated with Zod. CSV uploads validate content length, file size, row count, and every row. Unexpected API exceptions return a generic 500 response. Page error boundaries suppress exception details.
- Payment callback tokens are created and verified only on the server. They bind the payment ID, outcome, expected amount, expiry, and nonce. The callback rejects bad signatures, amount mismatches, expired tokens, and replays.
- Next.js sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.
- Local `.env*` files are ignored, with `.env.example` explicitly allowed. `.env` is not tracked. Secret-pattern scans of the working tree and Git history found no high-confidence API/private-key matches. The only connection-string-shaped match is the localhost example in `.env.example`, which uses default placeholder credentials.

## Known limitations and findings

- Login and reset rate limits use in-memory maps. They reset on process restart and are not shared across multiple instances. A distributed rate-limit store is needed for horizontally scaled production deployments. The deployment proxy must normalize `X-Forwarded-For` for reliable client IP limits.
- There is no email provider. In development, a password reset link (including its one-use token) is logged to the server console. Protect development logs and do not enable this behavior in production.
- `npm audit` reports **four high and zero critical** findings in the Prisma CLI dependency chain (`prisma`, `@prisma/config`, `deepmerge-ts`, and `effect`). The reported fix upgrades Prisma to 7.10.1, a major-version change. No dependency upgrade was made during this review.
- Expired session rows are rejected server-side; they may remain stored until logout or a future cleanup job.
