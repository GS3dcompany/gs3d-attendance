import { apiHandler } from '@/lib/api'
import { requireAdmin } from '@/lib/auth'
import { db } from '@/lib/db'
import { gzipSync } from 'zlib'
import { NextResponse } from 'next/server'

// ponytail: DB-agnostic JSON backup (Postgres via Prisma). The old implementation
// streamed a local SQLite file from a VPS path — dead code on Vercel. Upgrade path:
// switch to `pg_dump` if Postgres-native restore becomes a requirement.

const MODELS = [
  'department', 'designation', 'shift', 'holiday',
  'user', 'attendance', 'leaveBalance', 'leaveRequest', 'payrollRecord',
  'refreshToken', 'passwordReset', 'auditLog', 'notification', 'invitation',
  'attendanceConfig',
] as const

export const GET = apiHandler(async (req) => {
  await requireAdmin(req)

  const backup: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    version: 1,
    tables: {} as Record<string, unknown>,
  }

  for (const m of MODELS) {
    // Prisma exposes each model as a delegate property
    const delegate = (db as unknown as Record<string, { findMany: (a?: unknown) => Promise<unknown> }>)[m]
    if (typeof delegate?.findMany === 'function') {
      ;(backup.tables as Record<string, unknown>)[m] = await delegate.findMany()
    }
  }

  const json = JSON.stringify(backup, null, 2)
  const gz = gzipSync(Buffer.from(json, 'utf-8'))

  return new NextResponse(gz, {
    status: 200,
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="attendance-backup-${new Date().toISOString().slice(0, 10)}.json.gz"`,
      'Content-Length': String(gz.length),
    },
  })
})
