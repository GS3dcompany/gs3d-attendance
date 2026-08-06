import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { lazyRetentionSweep } from '@/lib/retention'

export const GET = apiHandler(async (req) => {
  await requireAdmin(req)
  const { searchParams } = new URL(req.url)
  const limit = Math.min(Number(searchParams.get('limit') || 100), 500)
  const action = searchParams.get('action')

  // Lazy retention sweep — runs at most once per 24h, purges expired rows
  lazyRetentionSweep().catch(() => {}) // fire-and-forget, don't block the read

  const logs = await db.auditLog.findMany({
    where: action ? { action } : {},
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
  return NextResponse.json({ logs })
})
