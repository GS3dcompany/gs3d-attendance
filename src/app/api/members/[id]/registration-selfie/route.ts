import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireAdmin, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { generateFaceDescriptor, detectFace } from '@/lib/face'
import { audit, clientIp } from '@/lib/audit'
import { notify } from '@/lib/notify'
import { compressSelfie } from '@/lib/selfie'

// Admin captures/updates a member's registration selfie
export const POST = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  const { selfie } = await req.json().catch(() => ({}))
  if (!selfie || typeof selfie !== 'string' || !selfie.startsWith('data:image/')) {
    throw new HttpError(400, 'A valid selfie is required')
  }
  // Verify the image contains a face before saving as reference
  const hasFace = await detectFace(selfie)
  if (!hasFace) {
    throw new HttpError(400, 'No face detected in the selfie. Please ensure the member\'s face is clearly visible.')
  }
  const target = await db.user.findUnique({ where: { id } })
  if (!target) throw new HttpError(404, 'Member not found')
  const descriptor = await generateFaceDescriptor(selfie)
  // Compress selfie before storing (max 512px, JPEG 60%, no EXIF)
  const compressed = await compressSelfie(selfie)
  await db.user.update({
    where: { id },
    data: { registrationSelfie: compressed, faceDescriptor: descriptor, faceRegisteredAt: new Date() },
  })
  await audit('FACE_REGISTER', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `For ${target.name}`, 'USER', id)
  await notify(target.id, 'Face registered', 'Your face reference has been registered by an admin.', 'ATTENDANCE')
  return NextResponse.json({ ok: true })
})

export const DELETE = apiHandler(async (req, { params }) => {
  const session = await requireAdmin(req)
  const { id } = await params
  await db.user.update({ where: { id }, data: { registrationSelfie: null, faceDescriptor: null, faceRegisteredAt: null } })
  await audit('FACE_REGISTER_CLEAR', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, `Cleared for ${id}`, 'USER', id)
  return NextResponse.json({ ok: true })
})
