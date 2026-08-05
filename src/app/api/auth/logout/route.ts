import { NextResponse } from 'next/server'
import { destroySession, getSession } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { audit, clientIp } from '@/lib/audit'

export const POST = apiHandler(async (req) => {
  const s = await getSession().catch(() => null)
  if (s) await audit('LOGOUT', { actorId: s.id, actorName: s.name, ip: clientIp(req) })
  await destroySession()
  return NextResponse.json({ ok: true })
})
