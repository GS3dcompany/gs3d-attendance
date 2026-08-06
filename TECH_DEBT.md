# Tech Debt Backlog

Tracked items that are non-critical but should be addressed before scale.

## Critical — Infrastructure

- [ ] **Container restart requires manual recovery**: The sandbox container's `/start.sh` (owned by root) only starts Caddy + the platform Python gateway — it does NOT start the Next.js server. After a container restart, the server is down until manually restarted. No cron daemon exists in the container and no auto-exec hooks are available.
  - **Recovery command**: `bash /home/z/my-project/recover.sh`
  - **What it does**: Starts `watchdog.mjs` (Node.js) which manages the production server with embedded env vars and auto-restart.
  - **Why**: The sandbox kills orphaned background processes when Bash sessions end, and container restarts wipe everything not in `/start.sh`. The `watchdog.mjs` process survives Bash session drops because Node.js's event loop keeps the process alive even when stdin/stdout disconnect.
  - **Permanent fix**: Would require root access to modify `/start.sh` to include the Next.js server boot, or the platform to auto-execute `keep_alive.sh`.

## High Priority (address before >100 users)
- [ ] **Rate limiting**: No rate limit on login/check-in/forgot-password APIs. Add a simple in-memory rate limiter (e.g. 10 logins/min/IP, 5 check-ins/min/user) to prevent brute-force and VLM cost abuse.
- [ ] **Refresh token rotation**: Refresh tokens are not rotated on use. Implement rotation + reuse detection for enhanced session security.
- [ ] **Session token contains full user object**: Role/department changes don't propagate until the 2h access token expires. Consider storing only `userId` in the token and fetching user on each request (with caching).
- [ ] **Selfie storage**: Selfies stored as base64 in SQLite. For production scale, move to S3/Supabase Storage and store URLs.

## Medium Priority (address before public launch)
- [ ] **Password policy**: Only 6-char minimum, no complexity. Add regex requiring mixed case + number.
- [ ] **Synchronous scrypt**: `scryptSync` blocks the event loop. Use async `scrypt` with callback.
- [ ] **Email integration**: Forgot-password returns token in dev only. Integrate real email/SMS for production.
- [ ] **Leave request date validation**: No server-side check that `fromDate <= toDate` or same-year.
- [ ] **Admin can edit own role via PATCH**: The last-admin guard prevents demotion but only for the *target* user, not self-demotion edge cases.

## Low Priority (nice-to-have)
- [ ] **`catch (err: any)` pattern**: 20+ sites lose the `ApiError.status` type. Standardize on `catch (err) { const e = err as ApiError }`.
- [ ] **Calendar client-side filtering**: Admin calendar fetches all users then filters client-side. Move to server-side query param.
- [ ] **Recharts bundle size**: Charts add ~200KB to the client bundle. Consider lazy-loading the Reports page.
- [ ] **PWA offline queue**: Only queues check-in/out. Could extend to leave requests.
- [ ] **Audit log retention**: No purge policy. Will grow indefinitely. Add 90-day retention.
