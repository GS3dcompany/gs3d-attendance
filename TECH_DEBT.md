# Tech Debt Backlog

Tracked items that are non-critical but should be addressed before scale.

## Critical — Infrastructure

- [x] **Container restart requires manual recovery**: The sandbox container's `/start.sh` (owned by root) only starts Caddy + the platform Python gateway — it does NOT start the Next.js server. After a container restart, the server is down until manually restarted. No cron daemon exists in the container and no auto-exec hooks are available.
  - **Mitigated**: `watchdog.mjs` runs as foreground Node.js process with embedded env vars, 15s health checks, and auto-restart on crash. Not fully automated on container restart (requires root access to `/start.sh`), but the server stays alive across Bash session drops. **[Batch: Reliability]**
  - **Recovery command**: `NODE_OPTIONS="--max-old-space-size=512" node /home/z/my-project/watchdog.mjs`

## High Priority

- [x] **Rate limiting**: No rate limit on login/check-in/forgot-password APIs. **DONE** — In-memory sliding window rate limiter (`src/lib/rate-limit.ts`), per IP+endpoint, 5 requests per 15 minutes on auth endpoints, auto-prunes every 5 minutes. **[Batch P2: Security]**
- [x] **Refresh token rotation**: Refresh tokens are not rotated on use. **DONE** — Rotation with reuse detection in `src/lib/auth.ts`. Each refresh revokes old token, issues new in same `tokenFamily`; reuse kills entire family. **[Batch P2: Security]**
- [x] **Session token contains full user object**: Role/department changes don't propagate until the 2h access token expires. **DONE** — `sessionVersion` (Int) on User model, embedded in access token as `sv`, validated on every request. `bumpSessionVersion()` called on role change, deactivation, password change. **[Batch P2: Security]**
- [ ] **Selfie storage**: Selfies stored as base64 in SQLite. For production scale, move to S3/Supabase Storage and store URLs.

## Medium Priority

- [x] **Password policy**: Only 6-char minimum, no complexity. **DONE** — `validatePassword()` requires 8+ chars, at least 1 letter and 1 digit. Applied to signup, change-password, reset-password, admin-reset. **[Batch P3: Hardening]**
- [ ] **Synchronous scrypt**: `scryptSync` blocks the event loop. Use async `scrypt` with callback. (Low real-world impact — scrypt is fast for single hashes at startup/login.)
- [x] **Email integration**: Forgot-password returns token in dev only. **DONE** — Removed dev token leak; always returns generic "If the email exists, a reset link has been sent." message. Production email integration is a separate infrastructure concern. **[Batch P3: Hardening]**
- [x] **Leave request date validation**: No server-side check that `fromDate <= toDate` or same-year. **DONE** — Added YYYY-MM-DD format check, `fromDate <= toDate`, no past dates, remaining balance check (Mon-Fri working days). **[Batch P4: Business Logic]**
- [x] **Admin can edit own role via PATCH**: The last-admin guard prevents demotion but only for the *target* user, not self-demotion edge cases. **DONE** — Self-demotion guard: `id === session.id` blocks own role change and deactivation. **[Batch P3: Hardening]**

## Security Headers & Hardening

- [x] **Security headers**: No CSP, X-Frame-Options, etc. **DONE** — Added in `next.config.ts`: X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, CSP with `unsafe-inline` for Next.js RSC, `frame-ancestors 'none'`, Permissions-Policy. **[Batch P3: Hardening]**

## Business Logic

- [x] **TOCTOU race on check-in**: `upsert` could create duplicate records under concurrent requests. **DONE** — Replaced with `create`-only + P2002 unique constraint catch. Added defensive config defaults. **[Batch P4: Business Logic]**

## Low Priority (nice-to-have)

- [x] **`catch (err: any)` pattern**: 20+ sites lose the `ApiError.status` type. **DONE (API routes & lib)** — Zero `catch (err: any)` in `src/app/api` and `src/lib`. Client-side toast handlers (`catch (err: any) { toast.error(err?.message) }`) remain as-is — low risk, cosmetic-only. **[Batch P6: Code Quality]**
- [ ] **Calendar client-side filtering**: Admin calendar fetches all users then filters client-side. *Intentionally kept client-side for now* — the dataset is small (<100 employees) and server-side filtering would add query complexity. Revisit if employee count exceeds 500.
- [x] **Recharts bundle size**: Charts add ~200KB to the client bundle. **DONE** — Removed dead code files (`attendance/reports.tsx`, `attendance/overview.tsx`, `ui/chart.tsx`) that imported recharts directly. Wrapped `DashboardOverview` and `ReportsPage` in `next/dynamic` with `ssr: false` to code-split the entire chart-heavy pages out of the initial bundle. **[Batch P6: Perf & Code Quality]**
- [x] **PWA offline queue**: Only queues check-in/out. Capped at **[Batch P6: Perf & Code Quality]** — Added `MAX_QUEUE_SIZE = 50` to `enqueueOfflineEvent`; oldest event dropped with `dropped` flag for caller toast warning. Could extend to leave requests in future.
- [ ] **Audit log retention**: No purge policy. Will grow indefinitely. *(Planned for P5)*

## Resolved / Not Applicable

- **Selfie compression**: *(Planned for P5 — downscale to 512px, JPEG q0.6, strip EXIF, pure-JS)*
- **Retention sweep for AuditLog, RefreshToken, PasswordReset**: *(Planned for P5 — lazy 90-day purge on read)*
