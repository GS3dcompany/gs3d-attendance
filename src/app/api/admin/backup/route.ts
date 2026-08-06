import { apiHandler } from '@/lib/api'
import { requireAdmin } from '@/lib/auth'
import { readFile } from 'fs/promises'
import { join } from 'path'
import { execSync } from 'child_process'
import { tmpdir } from 'os'
import { NextResponse } from 'next/server'

const PROJECT = '/home/z/my-project'
const DB_PATH = join(PROJECT, 'db/custom.db')

export const GET = apiHandler(async (req) => {
  await requireAdmin(req)

  const { Readable } = await import('stream')
  const { createWriteStream, unlinkSync, existsSync } = await import('fs')

  // Read the DB file
  const dbBuffer = await readFile(DB_PATH)

  // Zip it using the system zip command (available on Debian)
  const zipPath = join(tmpdir(), `attendance-backup-${Date.now()}.zip`)
  const dbCopyPath = join(tmpdir(), `custom.db`)

  // Write a temp copy, zip it, then stream the zip
  const { writeFile } = await import('fs/promises')
  await writeFile(dbCopyPath, dbBuffer)

  try {
    execSync(`zip -j "${zipPath}" "${dbCopyPath}"`, { stdio: 'pipe' })
  } finally {
    try { unlinkSync(dbCopyPath) } catch { /* ignore */ }
  }

  // Read the zip file
  const zipBuffer = await readFile(zipPath)

  // Clean up zip
  try { unlinkSync(zipPath) } catch { /* ignore */ }

  // Stream as downloadable zip
  return new NextResponse(zipBuffer, {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="attendance-backup-${new Date().toISOString().slice(0, 10)}.zip"`,
      'Content-Length': String(zipBuffer.length),
    },
  })
})
