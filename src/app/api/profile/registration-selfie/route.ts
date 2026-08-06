import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { requireUser, HttpError } from '@/lib/auth'
import { apiHandler } from '@/lib/api'
import { generateFaceDescriptor, detectFace } from '@/lib/face'
import { audit, clientIp } from '@/lib/audit'
import { notify } from '@/lib/notify'
import { compressSelfie } from '@/lib/selfie'

// Employee registers/updates their own face reference
export const POST = apiHandler(async (req) => {
  const session = await requireUser(req)
  const { selfie } = await req.json().catch(() => ({}))
  if (!selfie || typeof selfie !== 'string' || !selfie.startsWith('data:image/')) {
    throw new HttpError(400, 'A valid selfie is required')
  }
  // Verify the image contains a face before saving as reference
  const hasFace = await detectFace(selfie)
  if (!hasFace) {
    throw new HttpError(400, 'No face detected in the selfie. Please ensure your face is clearly visible and well-lit.')
  }
  // Generate an audit descriptor (non-blocking on failure)
  const descriptor = await generateFaceDescriptor(selfie)
  // Compress selfie before storing (max 512px, JPEG 60%, no EXIF)
  const compressed = await compressSelfie(selfie)
  await db.user.update({
    where: { id: session.id },
    data: {
      registrationSelfie: compressed,
      faceDescriptor: descriptor,
      faceRegisteredAt: new Date(),
    },
  })
  await audit('FACE_REGISTER', { actorId: session.id, actorName: session.name, ip: clientIp(req) }, 'Self-registration', 'USER', session.id)
  await notify(session.id, 'Face registered', 'Your face reference has been updated. Future check-ins will be verified against it.', 'ATTENDANCE')
  return NextResponse.json({ ok: true })
})

export const GET = apiHandler(async (req) => {
  const session = await requireUser(req)
  const user = await db.user.findUnique({ where: { id: session.id }, select: { registrationSelfie: true, faceRegisteredAt: true, faceDescriptor: true } })
  return NextResponse.json({
    registered: !!user?.registrationSelfie,
    registeredAt: user?.faceRegisteredAt,
    descriptor: user?.faceDescriptor,
    selfie: user?.registrationSelfie,
  })
})
