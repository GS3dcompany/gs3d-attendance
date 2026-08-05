import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async (req) => {
  const user = await getSession(req)
  return NextResponse.json({ user })
})
