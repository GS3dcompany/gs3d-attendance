import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async (req) => {
  await requireUser(req)
  const holidays = await db.holiday.findMany({ orderBy: { date: 'asc' } })
  return NextResponse.json({ holidays })
})

export const POST = apiHandler(async (req) => {
  await requireAdmin(req)
  const { name, date, type } = await req.json().catch(() => ({}))
  if (!name || !date) throw new HttpError(400, 'Name and date are required')
  const exists = await db.holiday.findUnique({ where: { date } })
  if (exists) throw new HttpError(409, 'A holiday already exists on this date')
  const item = await db.holiday.create({ data: { name, date, type: type || 'PUBLIC' } })
  return NextResponse.json({ holiday: item }, { status: 201 })
})
