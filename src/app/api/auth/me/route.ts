import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { apiHandler } from '@/lib/api'

export const GET = apiHandler(async () => {
  const user = await getSession()
  return NextResponse.json({ user })
})
