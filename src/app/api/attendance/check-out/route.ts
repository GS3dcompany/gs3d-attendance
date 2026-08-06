import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { todayKey, calcStatus, calcWorkHours, calcLateMinutes, calcEarlyExitMinutes, calcOvertimeHours, type CalcInput } from '@/lib/attendance'
import { getConfig } from '@/lib/config'
import { audit, clientIp, parseUserAgent } from '@/lib/audit'
import { notify } from '@/lib/notify'
import { verifyFaces } from '@/lib/face'
import { compressSelfie } from '@/lib/selfie'

export const POST = apiHandler(async (req) => {
  const session = await requireUser(req)
  const body = await req.json().catch(() => ({}))
  const { selfie, lat, lng, accuracy, livenessToken } = body
  if (!selfie || typeof selfie !== 'string') throw new HttpError(400, 'Selfie is required to check out')
  if (!selfie.startsWith('data:image/')) throw new HttpError(400, 'Invalid selfie data')
  if (selfie.length > 2_700_000) throw new HttpError(413, 'Selfie image too large. Please use a smaller image.')
  // Liveness token required
  if (!livenessToken || typeof livenessToken !== 'string') {
    throw new HttpError(400, 'Liveness verification token is required')
  }
  const tokenParts = livenessToken.split('-')
  const tokenTs = Number(tokenParts[0])
  if (!tokenTs || isNaN(tokenTs) || Date.now() - tokenTs > 60_000 || Date.now() - tokenTs < 0) {
    throw new HttpError(400, 'Liveness token expired or invalid. Please recapture your selfie.')
  }

  const key = todayKey()
  const now = new Date().toISOString()
  const ip = clientIp(req)
  const { browser, device } = parseUserAgent(req.headers.get('user-agent'))

  const existing = await db.attendance.findUnique({ where: { userId_date: { userId: session.id, date: key } } })
  if (!existing || !existing.checkIn) throw new HttpError(400, 'You must check in first before checking out')
  if (existing.checkOut) throw new HttpError(409, 'You have already checked out today')

  const cfg = await getConfig()

  // ── AI Face Verification ───────────────────────────────────────
  let faceVerified = false
  let faceScore: number | null = null
  if (cfg.faceVerificationRequired) {
    const user = await db.user.findUnique({ where: { id: session.id } })
    if (!user?.registrationSelfie) {
      throw new HttpError(400, 'No registered face found. Please complete face registration first.')
    }
    const result = await verifyFaces(user.registrationSelfie, selfie, cfg.faceMatchThreshold)
    faceVerified = result.match
    faceScore = result.score
    if (!faceVerified) {
      await audit('FACE_VERIFY_FAIL', { actorId: session.id, actorName: session.name, ip }, `checkout score=${result.score} ${result.reason}`, 'ATTENDANCE')
      throw new HttpError(403, `Face verification failed (score ${result.score}/100). ${result.reason}`)
    }
  }

  const calcInput: CalcInput = {
    officeStart: cfg.officeStart || '09:00', officeEnd: cfg.officeEnd || '18:00',
    lateThresholdMin: cfg.lateThresholdMin || 0, halfDayHours: cfg.halfDayHours || 5,
    fullDayHours: cfg.fullDayHours || 8, overtimeAfterHours: cfg.overtimeAfterHours || 9,
  }
  const workHours = calcWorkHours(existing.checkIn, now)
  const overtimeHours = calcOvertimeHours(existing.checkIn, now, workHours, calcInput)
  const lateMinutes = calcLateMinutes(existing.checkIn, calcInput)
  const earlyExitMinutes = calcEarlyExitMinutes(now, calcInput)
  const status = existing.status === 'WFH' ? 'WFH' : calcStatus(existing.checkIn, now, calcInput)

  // Compress selfie before storing (face verification already ran on the original)
  const compressedSelfie = await compressSelfie(selfie)

  const record = await db.attendance.update({
    where: { id: existing.id },
    data: {
      checkOut: now, selfieOut: compressedSelfie, workHours, overtimeHours, lateMinutes, earlyExitMinutes, status,
      outLat: lat ?? null, outLng: lng ?? null, outAccuracy: accuracy ?? null, outIp: ip, outBrowser: browser, outDevice: device,
      faceVerifiedOut: faceVerified, faceScoreOut: faceScore,
    },
  })

  await audit('CHECK_OUT', { actorId: session.id, actorName: session.name, ip }, `${key} ${new Date(now).toLocaleTimeString()} hrs=${workHours} face=${faceVerified ? `OK(${faceScore})` : 'skip'}`, 'ATTENDANCE', record.id)
  await notify(session.id, 'Checked out successfully', `You checked out at ${new Date(now).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}. Worked ${workHours?.toFixed(1)}h${overtimeHours > 0 ? ` · ${overtimeHours}h overtime` : ''}.${faceVerified ? ' Face verified.' : ''}`, 'ATTENDANCE')
  return NextResponse.json({ record, faceVerified, faceScore })
})
