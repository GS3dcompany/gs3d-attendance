import { db } from './db'

export interface AuditContext {
  actorId?: string | null
  actorName?: string | null
  ip?: string | null
}

export async function audit(action: string, ctx: AuditContext, detail?: string, targetType?: string, targetId?: string) {
  try {
    await db.auditLog.create({
      data: {
        action,
        actorId: ctx.actorId || null,
        actorName: ctx.actorName || null,
        detail: detail || null,
        targetType: targetType || null,
        targetId: targetId || null,
        ip: ctx.ip || null,
      },
    })
  } catch (e) {
    console.error('audit log failed:', e)
  }
}

export function clientIp(req: Request): string {
  const h = req.headers
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    'unknown'
}

export function parseUserAgent(ua: string | null): { browser: string; device: string } {
  if (!ua) return { browser: 'unknown', device: 'unknown' }
  let browser = 'unknown'
  if (/edg/i.test(ua)) browser = 'Edge'
  else if (/chrome|chromium|crios/i.test(ua)) browser = 'Chrome'
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox'
  else if (/safari/i.test(ua)) browser = 'Safari'
  let device = 'Desktop'
  if (/android|iphone|ipad|mobile/i.test(ua)) {
    device = /ipad|tablet/i.test(ua) ? 'Tablet' : 'Mobile'
  }
  // OS
  let os = ''
  if (/windows/i.test(ua)) os = 'Windows'
  else if (/mac os|iphone|ipad/i.test(ua)) os = 'iOS/macOS'
  else if (/android/i.test(ua)) os = 'Android'
  else if (/linux/i.test(ua)) os = 'Linux'
  return { browser: `${browser}${os ? ' · ' + os : ''}`, device }
}
