# 09 — Security and Authentication Plan

MVP is local-only, but is built as if it will be hosted (spec §10): no
hardcoded secrets, no trust in client-supplied ownership, secure defaults.

## 1. Authentication

- Email + password registration/login (Auth.js credentials flow or equivalent
  reviewed implementation in Phase 3 — chosen for maintenance, not novelty).
- Passwords hashed with argon2id or bcrypt (cost ≥ 12); never stored/logged.
- Session: httpOnly, Secure (in production/HTTPS), SameSite=Lax cookie;
  server-side session record allows instant revocation.
- Login throttling: exponential backoff/lockout after repeated failures;
  generic error message (no account enumeration).
- Password reset: token-based (single-use, expiring) — Phase 3 if time-boxed
  scope allows, otherwise admin-assisted reset documented; never by emailing
  plaintext.

### First administrator (local, Phase 3d)

There is no in-app role-promotion UI. To create the first administrator:

1. Register a normal account in the app with your own password.
2. In your own terminal at the project root, run:
   `node scripts/promote-admin.mjs you@example.com`
   (add `revoke` as a second argument to demote back to `FARMER`).
3. Sign out and sign in again to start an admin session.

The script reads `DATABASE_URL` from the local (git-ignored) `.env`, changes
only the `User.role` field, and writes an `ADMIN_PROMOTE` / `ADMIN_REVOKE`
row to `AuditLog`. It never creates users and never prints or stores
credentials. Only run it on a machine you control.

## 2. Authorization

Roles: `FARMER` (own data), `TECHNICIAN` (own data + plots explicitly shared
with them — sharing mechanism is a Phase-4 decision), `ADMIN` (fertilizer/
reference/rule verification, user management). Every service-layer function
takes the acting user and checks ownership (`farm.ownerId`) or role before
acting; route handlers never trust IDs from the client. Admin endpoints are
role-gated in both middleware and service layer (defence in depth).

## 3. Input & data protection

- zod validation on every input (types, ranges, enums, unit allow-lists);
  Prisma parameterised queries only (no string-built SQL).
- Attachments: extension + MIME sniffing, size cap, random storage names,
  stored outside `public/` under `uploads/`, served only through an
  ownership-checked route; path-traversal-safe joins.
- CSRF: framework server-action/route protections retained; mutations are
  never GET. CORS: same-origin only in v1.
- Security headers via Next config: CSP (self + data images), HSTS (prod),
  `X-Content-Type-Options`, `Referrer-Policy`.
- `.env.local` git-ignored; `.env.example` contains placeholders only.
  `NEXTAUTH_SECRET`/session secret generated per environment, never committed.
- Dependency hygiene: lockfile committed, `npm audit` in CI-style checklist,
  minimal dependency set (architecture constraint: lightweight on this machine).

## 4. Privacy & logging

Local-first: farm/lab data stays on the owner's machine in v1. Logs are
structured, excluded from secrets and file contents, and rotated locally.
AuditLog (doc 02) records security-relevant actions (login, verification,
plan confirmation, deletions) without personal payloads beyond IDs.

## 5. Testing (Phase 4 gate)

Auth flows, cross-user access attempts (expect 404), role escalation attempts,
invalid/oversized uploads, session expiry, and validation fuzzing of numeric
inputs are automated tests in `tests/security/` before any hosting.
