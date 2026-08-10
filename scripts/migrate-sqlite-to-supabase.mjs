#!/usr/bin/env node
/**
 * Migrate data from the local SQLite DB (db/custom.db) to Supabase Postgres.
 * Run: DATABASE_URL="postgresql://..." node scripts/migrate-sqlite-to-supabase.mjs
 *
 * Converts Prisma/SQLite conventions -> Postgres:
 *  - DateTime stored as epoch-ms INTEGER  -> JS Date (timestamp)
 *  - Boolean stored as 0/1                -> JS boolean
 * Uses the generated Prisma client for parameter binding (session pooler 5432
 * recommended: transaction pooler 6543 can hang on schema/setup work).
 */
import Database from 'better-sqlite3'
import { PrismaClient } from '@prisma/client'

const SQLITE_PATH = process.env.SQLITE_PATH || 'db/custom.db'
const prisma = new PrismaClient()

// DateTime columns per model (from prisma/schema.prisma)
const DATE_COLS = {
  Department: ['createdAt', 'updatedAt'],
  Designation: ['createdAt', 'updatedAt'],
  Shift: ['createdAt', 'updatedAt'],
  Holiday: ['createdAt', 'updatedAt'],
  User: ['faceRegisteredAt', 'lastActiveAt', 'passwordChangedAt', 'deletedAt', 'createdAt', 'updatedAt'],
  Attendance: ['deletedAt', 'createdAt', 'updatedAt'],
  LeaveBalance: ['createdAt', 'updatedAt'],
  LeaveRequest: ['createdAt', 'updatedAt'],
  PayrollRecord: ['paidAt', 'createdAt', 'updatedAt'],
  RefreshToken: ['expiresAt', 'createdAt', 'revokedAt'],
  PasswordReset: ['expiresAt', 'usedAt', 'createdAt'],
  AuditLog: ['createdAt'],
  Notification: ['createdAt'],
  AttendanceConfig: ['updatedAt'],
  Invitation: ['acceptedAt', 'expiresAt', 'createdAt'],
}

// Boolean columns per model
const BOOL_COLS = {
  Department: ['active'],
  User: ['active'],
  Attendance: ['faceVerifiedIn', 'faceVerifiedOut'],
  Notification: ['read'],
  AttendanceConfig: ['allowWfh', 'geolocationRequired', 'faceVerificationRequired'],
}

// FK-safe insertion order (children after parents)
const ORDER = [
  'Department', 'Designation', 'Shift', 'Holiday', 'User', 'AttendanceConfig',
  'LeaveBalance', 'LeaveRequest', 'PayrollRecord', 'RefreshToken',
  'PasswordReset', 'Notification', 'Attendance', 'AuditLog',
]

function toDate(v) {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') return new Date(v)
  const s = String(v).trim()
  if (/^\d{13}$/.test(s)) return new Date(Number(s))
  if (/^\d{10}$/.test(s)) return new Date(Number(s) * 1000)
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(s)) {
    let iso = s.replace(' ', 'T')
    if (!iso.endsWith('Z')) iso += 'Z'
    return new Date(iso)
  }
  return new Date(s)
}

function convert(table, col, value) {
  if (value === null || value === undefined) return null
  if (BOOL_COLS[table]?.includes(col)) return !!value
  if (DATE_COLS[table]?.includes(col)) return toDate(value)
  return value
}

const sqlite = new Database(SQLITE_PATH, { readonly: true })

// Postgres columns per table
const pgCols = {}
for (const table of ORDER) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, table
  )
  pgCols[table] = new Set(rows.map((r) => r.column_name))
}

let total = 0
for (const table of ORDER) {
  const info = sqlite.prepare(`PRAGMA table_info("${table}")`).all()
  const cols = info.map((c) => c.name).filter((c) => pgCols[table].has(c))
  if (cols.length === 0) { console.log(`${table}: no columns, skip`); continue }

  const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all()
  if (rows.length === 0) { console.log(`${table}: 0 rows`); continue }

  const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ')
  const colList = cols.map((c) => `"${c}"`).join(', ')
  const sql = `INSERT INTO "${table}" (${colList}) VALUES (${placeholders})`

  for (const row of rows) {
    const params = cols.map((c) => convert(table, c, row[c]))
    await prisma.$executeRawUnsafe(sql, ...params)
  }
  console.log(`${table}: ${rows.length} rows inserted`)
  total += rows.length
}

console.log(`\nDONE — ${total} rows migrated`)
await prisma.$disconnect()
