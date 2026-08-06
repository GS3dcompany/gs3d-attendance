import { db } from './db'

/**
 * Lazy data retention sweep.
 *
 * Runs transparently on audit read (or any caller).
 * If the last cleanup was > 24h ago, purge expired rows in background.
 * No cron needed — suitable for environments without reliable cron.
 *
 * Retention config:
 *   - AUDIT_RETENTION_DAYS env var (default: 90)
 *   - REFRESH_TOKEN_RETENTION_DAYS env var (default: 31 — just beyond the 30-day token TTL)
 *   - PASSWORD_RESET_RETENTION_DAYS env var (default: 7 — tokens expire in 30min anyway)
 */

let lastSweep = 0
const SWEEP_INTERVAL_MS = 24 * 60 * 60 * 1000 // 24 hours

const AUDIT_RETENTION_DAYS = Number(process.env.AUDIT_RETENTION_DAYS) || 90
const REFRESH_TOKEN_RETENTION_DAYS = Number(process.env.REFRESH_TOKEN_RETENTION_DAYS) || 31
const PASSWORD_RESET_RETENTION_DAYS = Number(process.env.PASSWORD_RESET_RETENTION_DAYS) || 7

export interface SweepResult {
  auditsDeleted: number
  refreshTokensDeleted: number
  passwordResetsDeleted: number
}

/**
 * Run the lazy sweep if enough time has passed since the last one.
 * Returns sweep counts if a sweep ran, or null if it was skipped (too soon).
 * Designed to be called in a fire-and-forget pattern.
 */
export async function lazyRetentionSweep(): Promise<SweepResult | null> {
  const now = Date.now()
  if (now - lastSweep < SWEEP_INTERVAL_MS) return null
  lastSweep = now

  const cutoff = new Date(now)
  try {
    const [auditsDeleted, refreshTokensDeleted, passwordResetsDeleted] = await Promise.all([
      // AuditLog: delete rows older than AUDIT_RETENTION_DAYS
      (async () => {
        cutoff.setTime(now - AUDIT_RETENTION_DAYS * 86400_000)
        const result = await db.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } })
        return result.count
      })(),

      // RefreshToken: delete expired + old rows (double buffer)
      (async () => {
        cutoff.setTime(now - REFRESH_TOKEN_RETENTION_DAYS * 86400_000)
        const result = await db.refreshToken.deleteMany({
          where: {
            OR: [
              { expiresAt: { lt: new Date() } },
              { createdAt: { lt: cutoff } },
            ],
          },
        })
        return result.count
      })(),

      // PasswordReset: delete used/old rows
      (async () => {
        cutoff.setTime(now - PASSWORD_RESET_RETENTION_DAYS * 86400_000)
        const result = await db.passwordReset.deleteMany({
          where: {
            OR: [
              { usedAt: { not: null } },
              { expiresAt: { lt: new Date() } },
              { createdAt: { lt: cutoff } },
            ],
          },
        })
        return result.count
      })(),
    ])

    if (auditsDeleted > 0 || refreshTokensDeleted > 0 || passwordResetsDeleted > 0) {
      console.info(
        `[retention] Sweep complete: ${auditsDeleted} audits, ${refreshTokensDeleted} refresh tokens, ${passwordResetsDeleted} password resets purged`
      )
    }

    return { auditsDeleted, refreshTokensDeleted, passwordResetsDeleted }
  } catch (e) {
    console.error('[retention] Sweep failed:', e)
    return null
  }
}
