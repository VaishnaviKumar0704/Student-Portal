# Northfield Student Portal

## 1. Overview

Northfield Student Portal is an original student and academic services portal built for a 72-hour assignment. It demonstrates student self-service, academic administration, support workflows, and a mock payment flow.

**Live demo:** [student-portal-5j4s.vercel.app](https://student-portal-5j4s.vercel.app)

## 2. Demo logins

These are fictional demo accounts:

- **Admin:** `admin@northfield.edu` / `NorthfieldAdmin2026!`
- **Student:** `NF-001` / `NorthfieldStudent2026!`
- All 40 students (`NF-001` to `NF-040`) share the student demo password above.
- `NF-001`, `NF-002`, and `NF-003` have failed courses for testing re-exam registration.

## 3. Features

- Student sign-in with student ID, dashboard, and profile.
- Results filtered by term and programme, with SGPA and CGPA.
- Re-exam registration with a mock payment gateway, including retry, continue payment, and cancellation.
- Published notices and student support tickets with replies and status tracking.
- Admin area for publishing results by form or CSV, managing notices, replying to tickets, reviewing applications, and viewing the audit log.
- Bonus features: downloadable result PDF, password reset, and photocopy or revaluation applications.

## 4. Tech stack

- Next.js App Router and TypeScript
- Prisma and PostgreSQL on Neon
- Zod validation
- Tailwind CSS
- Vercel deployment

## 5. Local setup

### Prerequisites

- Node.js and npm
- A PostgreSQL database, such as a Neon project
- Git

### Run locally

```bash
git clone <repository-url>
cd <repository-directory>
npm install
```

Copy `.env.example` to `.env`. Configure these variable names in your local `.env`:

- `DATABASE_URL`
- `MOCK_PAYMENT_SECRET`

Use a Neon **direct** connection string for local development and schema migrations. Run migrations and seed demo data:

```bash
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

For Vercel, configure `DATABASE_URL` with Neon's **pooled** connection string for application traffic, and configure `MOCK_PAYMENT_SECRET` as a server-side secret. Run migrations separately with the direct connection string before deploying. This project currently reads a single `DATABASE_URL`, so use the direct connection for the migration command and the pooled connection for the deployed app.

The production build command runs `prisma generate` before `next build`.

## Resetting the demo

To clear re-exam registrations, payments, academic applications, and tickets for the 40 demo students and restore their seeded failed-course state, run:

```bash
npm run demo:reset -- --confirm
```

The script refuses to run without the explicit `--confirm` flag and prints only the target database host before resetting. It restores the two Term 1 failed courses for `NF-001`, `NF-002`, and `NF-003`.

## 6. Security summary

- Server-side session and role checks protect pages and API routes.
- Student data access is scoped to the student associated with the current session.
- Payment callbacks use an HMAC signature and replay protection.
- Password reset tokens are single-use, stored as hashes, and expire.
- State-changing browser requests use origin checks; security response headers are configured.
- Administrative changes are recorded in an audit log.

See [SECURITY.md](SECURITY.md) for the fuller security review and known limitations.

## 7. Assumptions

- All people, accounts, programmes, and academic records in the demo are fictional.
- The sample institution has two programmes, 40 students, and three terms.
- Fees are placeholders: **$25 per re-exam course**, **$10 for photocopy**, and **$35 for revaluation**.
- The payment gateway is a mock and does not process real payments.

## 8. Trade-offs and known limitations

- Payments are simulated; no real payment provider is connected.
- Login rate limiting uses in-memory storage. Multiple app instances would need a shared store such as Redis.
- Password reset links are logged to the server console in development. There is no email provider, so password reset will not work in production until one is configured.
- `npm audit` reports four high findings in the Prisma CLI toolchain, including `deepmerge-ts` and `effect`. The available fix requires a breaking Prisma 7 upgrade, which was deferred to protect the working build.
- A free-tier database may take a few seconds to wake after being idle.
- Expired session rows are rejected but are not purged automatically.

## 9. Pricing idea

A possible model is per student, per year. These example prices are **illustrative only** and are not a quote:

- **Starter:** $5 per student/year for small colleges and core student services.
- **Standard:** $10 per student/year, including payment and revaluation workflows.
- **Enterprise:** custom pricing for SSO, email/SMS delivery, real payment gateway integration, and support.

## 10. Reference sites

The scope and user experience of large university student portals, including NMIMS Student Zone, SAP Student Lifecycle Management, and Ellucian, were studied to understand what a portal commonly includes. Northfield Student Portal is an original project: no branding, code, text, or assets were copied, and no affiliation is implied.

## 11. AI-tools disclosure

The code was written by OpenAI Codex (CLI) in the VS Code terminal, guided by prompts and an `AGENTS.md` rules file. Claude (Anthropic) was used for planning, step-by-step guidance, and review of outputs. The author, **VaishnaviKumar0704**, reviewed the outputs, ran tests, and manually checked behaviour in the browser.

## 12. Project structure

```text
src/
  app/
    admin/       Admin pages
    api/          Route handlers
    student/     Student pages
  components/     Shared UI and forms
  lib/            Auth, data access, validation, payments, and security helpers
prisma/
  schema.prisma   Database schema
  seed.ts         Fictional demo data
tests/            Automated tests
public/           Static assets
```
