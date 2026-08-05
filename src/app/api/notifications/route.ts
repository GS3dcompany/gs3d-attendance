import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async (req) => {
  const s = await requireUser(req)
  const notifications = await db.notification.findMany({
    where: { userId: s.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  const unread = await db.notification.count({ where: { userId: s.id, read: false } })
  return NextResponse.json({ notifications, unread })
})

export const POST = apiHandler(async (req) => {
  const s = await requireUser(req)
  const { action } = await req.json().catch(() => ({}))
  if (action === 'markAllRead') {
    await db.notification.updateMany({ where: { userId: s.id, read: false }, data: { read: true } })
    return NextResponse.json({ ok: true })
  }
  if (action === 'markRead') {
    const { id } = await req.json().catch(() => ({}))
    if (!id) throw new HttpError(400, 'id required')
    await db.notification.updateMany({ where: { id, userId: s.id }, data: { read: true } })
    return NextResponse.json({ ok: true })
  }
  throw new HttpError(400, 'Unknown action')
})

export const DELETE = apiHandler(async (req) => {
  const s = await requireUser(req)
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (id) {
    await db.notification.deleteMany({ where: { id, userId: s.id } })
  } else {
    await db.notification.deleteMany({ where: { userId: s.id } })
  }
  return NextResponse.json({ ok: true })
})
