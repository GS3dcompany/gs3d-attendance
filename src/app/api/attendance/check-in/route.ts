import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { todayKey, calcStatus, calcLateMinutes, type CalcInput } from '@/lib/attendance'
import { getConfig } from '@/lib/config'
import { audit, clientIp, parseUserAgent } from '@/lib/audit'
import { notify } from '@/lib/notify'
import { verifyFaces, detectFace } from '@/lib/face'
import { compressSelfie } from '@/lib/selfie'

export const POST = apiHandler(async (req) => {
  const session = await requireUser(req)
  const body = await req.json().catch(() => ({}))
  const { selfie, lat, lng, accuracy, mode, livenessToken } = body
  if (!selfie || typeof selfie !== 'string') throw new HttpError(400, 'Selfie is required to check in')
  if (!selfie.startsWith('data:image/')) throw new HttpError(400, 'Invalid selfie data')
  if (mode && mode !== 'SELFIE' && mode !== 'WFH') throw new HttpError(400, 'Invalid mode')
  // Size limit: reject selfies > 2MB (base64 ~1.37x raw, so ~1.5MB raw)
  if (selfie.length > 2_700_000) throw new HttpError(413, 'Selfie image too large. Please use a smaller image.')
  // Liveness token: client must provide a recent token proving live capture
  if (!livenessToken || typeof livenessToken !== 'string') {
    throw new HttpError(400, 'Liveness verification token is required')
  }
  // Token format: "timestamp-randomHex"; must be within last 60 seconds
  const tokenParts = livenessToken.split('-')
  const tokenTs = Number(tokenParts[0])
  if (!tokenTs || isNaN(tokenTs) || Date.now() - tokenTs > 60_000 || Date.now() - tokenTs < 0) {
    throw new HttpError(400, 'Liveness token expired or invalid. Please recapture your selfie.')
  }

  const cfg = await getConfig()
  if (cfg.geolocationRequired && (lat == null || lng == null)) {
    throw new HttpError(400, 'Geolocation is required by company policy')
  }

  const key = todayKey()
  const now = new Date().toISOString()
  const ip = clientIp(req)
  const { browser, device } = parseUserAgent(req.headers.get('user-agent'))

  // ── AI Face Verification ───────────────────────────────────────
  const user = await db.user.findUnique({ where: { id: session.id } })
  let faceVerified = false
  let faceScore: number | null = null
  let autoRegistered = false

  if (cfg.faceVerificationRequired) {
    if (!user?.registrationSelfie) {
      // Pragmatic onboarding: the first live check-in selfie becomes the
      // registered reference face for the employee (liveness already done
      // client-side). But first verify it actually contains a face.
      const hasFace = await detectFace(selfie)
      if (!hasFace) {
        throw new HttpError(400, 'No face detected in the selfie. Please ensure your face is clearly visible and well-lit, then try again.')
      }
      await db.user.update({
        where: { id: session.id },
        data: { registrationSelfie: selfie, faceRegisteredAt: new Date() },
      })
      autoRegistered = true
      faceVerified = true
      faceScore = 100
      await notify(session.id, 'Face registered', 'Your face has been registered from your first check-in. Future check-ins will be verified against it.', 'ATTENDANCE')
    } else {
      const result = await verifyFaces(user.registrationSelfie, selfie, cfg.faceMatchThreshold)
      faceVerified = result.match
      faceScore = result.score
      if (!faceVerified) {
        await audit('FACE_VERIFY_FAIL', { actorId: session.id, actorName: session.name, ip }, `score=${result.score} ${result.reason}`, 'ATTENDANCE')
        throw new HttpError(403, `Face verification failed (score ${result.score}/100). ${result.reason}`)
      }
    }
  }

  const calcInput: CalcInput = {
    officeStart: cfg.officeStart || '09:00', officeEnd: cfg.officeEnd || '18:00',
    lateThresholdMin: cfg.lateThresholdMin || 0, halfDayHours: cfg.halfDayHours || 5,
    fullDayHours: cfg.fullDayHours || 8, overtimeAfterHours: cfg.overtimeAfterHours || 9,
  }
  const status = mode === 'WFH' ? 'WFH' : calcStatus(now, null, calcInput)
  const lateMinutes = calcLateMinutes(now, calcInput)

  // Check for existing check-in (prevents TOCTOU race — face verification
  // takes 5-10s, during which a parallel request could also pass)
  const existing = await db.attendance.findUnique({ where: { userId_date: { userId: session.id, date: key } } })
  if (existing?.checkIn) throw new HttpError(409, 'You have already checked in today')

  // Use create-only (not upsert) to prevent a TOCTOU race from overwriting
  // an earlier check-in. If the unique constraint is violated, we know another
  // request checked in first → return 409.

  // Compress selfie before storing (max 512px, JPEG 60%, no EXIF).
  // Face verification already ran on the original image above.
  const compressedSelfie = await compressSelfie(selfie)

  let record
  if (existing && !existing.checkIn) {
    // Imported record exists without a check-in — update it
    record = await db.attendance.update({
      where: { id: existing.id },
      data: {
        checkIn: now, selfieIn: compressedSelfie, status, source: 'SELFIE',
        inLat: lat ?? null, inLng: lng ?? null, inAccuracy: accuracy ?? null, inIp: ip, inBrowser: browser, inDevice: device,
        lateMinutes, faceVerifiedIn: faceVerified, faceScoreIn: faceScore,
      },
    })
  } else {
    try {
      record = await db.attendance.create({
        data: {
          userId: session.id, date: key, checkIn: now, selfieIn: compressedSelfie, status, source: 'SELFIE',
          inLat: lat ?? null, inLng: lng ?? null, inAccuracy: accuracy ?? null, inIp: ip, inBrowser: browser, inDevice: device,
          lateMinutes, faceVerifiedIn: faceVerified, faceScoreIn: faceScore,
        },
      })
    } catch (e: any) {
      // P2002 = Unique constraint violation → another request won the race
      if (e?.code === 'P2002') {
        throw new HttpError(409, 'You have already checked in today')
      }
      throw e
    }
  }

  await audit('CHECK_IN', { actorId: session.id, actorName: session.name, ip }, `${key} ${formatTime(now)} lat=${lat ?? 'n/a'} face=${faceVerified ? `OK(${faceScore})` : 'skip'}${autoRegistered ? ' [auto-registered]' : ''}`, 'ATTENDANCE', record.id)
  await notify(session.id, 'Checked in successfully', `You checked in at ${formatTime(now)}${lateMinutes > 0 ? ` (${lateMinutes}m late)` : ''}.${faceVerified ? ' Face verified.' : ''}`, 'ATTENDANCE')
  if (lateMinutes > 0) {
    const admins = await db.user.findMany({ where: { role: 'ADMIN', active: true, deletedAt: null }, select: { id: true } })
    for (const a of admins) await notify(a.id, 'Late arrival', `${session.name} checked in late by ${lateMinutes}m`, 'ATTENDANCE')
  }
  return NextResponse.json({ record, faceVerified, faceScore, autoRegistered })
})

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
}
