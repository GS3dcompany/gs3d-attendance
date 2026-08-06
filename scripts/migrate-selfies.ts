/**
 * One-time migration: recompress all existing oversized selfies in place.
 *
 * Run: npx tsx scripts/migrate-selfies.ts
 *
 * - Scans all User.registrationSelfie and Attendance.selfieIn/selfieOut
 * - Recompresses any selfie > 100KB (base64 part)
 * - Replaces with max 512px JPEG 60% no-EXIF version
 * - Also recompresses User.profilePhoto
 *
 * Safe to re-run — already-compressed images will be re-compressed but
 * the output will be identical or smaller.
 */

import { PrismaClient } from '@prisma/client'
import sharp from 'sharp'

const MAX_DIM = 512
const JPEG_QUALITY = 60
const SIZE_THRESHOLD = 100_000 // only recompress if > 100KB

async function compress(dataUri: string): Promise<string> {
  if (!dataUri || !dataUri.startsWith('data:image/')) return dataUri
  try {
    const match = dataUri.match(/^data:image\/\w+;base64,(.+)$/)
    if (!match) return dataUri
    const buf = Buffer.from(match[1], 'base64')
    const out = await sharp(buf)
      .resize(MAX_DIM, MAX_DIM, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: JPEG_QUALITY, force: true })
      .withMetadata({})
      .toBuffer()
    return `data:image/jpeg;base64,${out.toString('base64')}`
  } catch {
    return dataUri
  }
}

function b64Size(dataUri: string): number {
  if (!dataUri?.includes(',')) return 0
  return Math.floor((dataUri.split(',')[1] || '').length * 3 / 4)
}

async function main() {
  const db = new PrismaClient()
  console.log('[migrate] Scanning oversized selfies...')

  // Process User.registrationSelfie
  const users = await db.user.findMany({
    where: { registrationSelfie: { not: null } },
    select: { id: true, name: true, registrationSelfie: true },
  })
  let userProcessed = 0
  let userSaved = 0
  for (const u of users) {
    const self = u.registrationSelfie!
    const origSize = b64Size(self)
    if (origSize > SIZE_THRESHOLD) {
      const compressed = await compress(self)
      const newSize = b64Size(compressed)
      if (newSize < origSize) {
        await db.user.update({ where: { id: u.id }, data: { registrationSelfie: compressed } })
        userSaved++
        console.log(`  User ${u.name}: ${(origSize / 1024).toFixed(0)}KB → ${(newSize / 1024).toFixed(0)}KB`)
      }
    }
    userProcessed++
  }
  console.log(`[migrate] Users: ${userProcessed} scanned, ${userSaved} recompressed`)

  // Process Attendance selfies
  const records = await db.attendance.findMany({
    where: { deletedAt: null, OR: [{ selfieIn: { not: null } }, { selfieOut: { not: null } }] },
    select: { id: true, date: true, selfieIn: true, selfieOut: true },
  })
  let attProcessed = 0
  let attSaved = 0
  for (const r of records) {
    const updates: any = {}
    if (r.selfieIn && b64Size(r.selfieIn) > SIZE_THRESHOLD) {
      updates.selfieIn = await compress(r.selfieIn)
      attSaved++
    }
    if (r.selfieOut && b64Size(r.selfieOut) > SIZE_THRESHOLD) {
      updates.selfieOut = await compress(r.selfieOut)
      attSaved++
    }
    if (Object.keys(updates).length > 0) {
      await db.attendance.update({ where: { id: r.id }, data: updates })
    }
    attProcessed++
  }
  console.log(`[migrate] Attendance: ${attProcessed} scanned, ${attSaved} fields recompressed`)

  // Process User.profilePhoto
  const profiles = await db.user.findMany({
    where: { profilePhoto: { not: null } },
    select: { id: true, name: true, profilePhoto: true },
  })
  let profileProcessed = 0
  let profileSaved = 0
  for (const p of profiles) {
    const orig = p.profilePhoto!
    if (b64Size(orig) > SIZE_THRESHOLD) {
      const compressed = await compress(orig)
      if (b64Size(compressed) < b64Size(orig)) {
        await db.user.update({ where: { id: p.id }, data: { profilePhoto: compressed } })
        profileSaved++
        console.log(`  Profile ${p.name}: ${(b64Size(orig) / 1024).toFixed(0)}KB → ${(b64Size(compressed) / 1024).toFixed(0)}KB`)
      }
    }
    profileProcessed++
  }
  console.log(`[migrate] ProfilePhotos: ${profileProcessed} scanned, ${profileSaved} recompressed`)
  console.log('[migrate] Done.')
  await db.$disconnect()
}

main().catch((e) => { console.error('[migrate] Fatal:', e); process.exit(1) })
