import ZAI from 'z-ai-web-dev-sdk'

export interface FaceVerificationResult {
  match: boolean
  score: number // 0-100
  reason: string
}

let zaiInstance: Awaited<ReturnType<typeof ZAI.create>> | null = null

async function getZai() {
  if (!zaiInstance) zaiInstance = await ZAI.create()
  return zaiInstance
}

/**
 * Compare two face photos and determine if they show the same person.
 * Uses the vision-language model to perform true face verification
 * (like AWS Rekognition CompareFaces / Azure Face Verify).
 *
 * @param selfieA base64 data URL of the reference (registration) selfie
 * @param selfieB base64 data URL of the live selfie to verify
 * @param threshold minimum confidence (0-100) to accept as a match
 */
export async function verifyFaces(
  selfieA: string,
  selfieB: string,
  threshold: number = 70
): Promise<FaceVerificationResult> {
  const zai = await getZai()
  const prompt = `You are a precise biometric face-verification AI. Two face photographs are provided: PHOTO 1 (the registered reference) and PHOTO 2 (a live capture).

Determine whether PHOTO 1 and PHOTO 2 depict the SAME person. Compare facial structure, jawline, eye shape, nose, mouth, eyebrows, ear shape, and other immutable biometric features. Ignore differences in lighting, background, hair style/color, glasses, facial hair, and expression.

Respond with ONLY a compact JSON object, no markdown, no extra text:
{"same_person": true|false, "confidence": <integer 0-100>, "reason": "<one short sentence>"}

IMPORTANT:
- "confidence" MUST represent the probability that they are the SAME person.
  - If they ARE the same person: confidence should be HIGH (70-100).
  - If they are DIFFERENT people: confidence should be LOW (0-40).
- "same_person" must be consistent with the confidence (true if confidence >= 50, false otherwise).
- Be strict: if you cannot clearly confirm identity, set confidence low and same_person=false.`

  try {
    const response = await zai.chat.completions.createVision({ model: 'glm-4v',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: selfieA } },
            { type: 'image_url', image_url: { url: selfieB } },
          ],
        },
      ],
      thinking: { type: 'disabled' },
    })
    const raw = response.choices[0]?.message?.content || ''
    return parseVerification(raw, threshold)
  } catch (e) {
    console.error('Face verification VLM error:', e)
    // Fail safe: do not grant access on infrastructure error
    return { match: false, score: 0, reason: 'Face verification service unavailable' }
  }
}

function parseVerification(raw: string, threshold: number): FaceVerificationResult {
  // Extract first JSON object from the response (handles minor wrapper text)
  const m = raw.match(/\{[\s\S]*?\}/)
  if (!m) return { match: false, score: 0, reason: 'Could not parse verification result' }
  try {
    const obj = JSON.parse(m[0])
    let score = Math.max(0, Math.min(100, Math.round(Number(obj.confidence) || 0)))
    const same = Boolean(obj.same_person)
    // Reconcile: if the model says same_person=false but gave a high confidence,
    // it likely meant "confident they're different" — invert so score always
    // represents "probability they're the same person".
    if (!same && score >= 50) score = 100 - score
    // Match requires BOTH the model's same_person flag AND the score to clear threshold
    const match = same && score >= threshold
    return {
      match,
      score,
      reason: String(obj.reason || (match ? 'Identity confirmed' : 'Identity not confirmed')),
    }
  } catch {
    return { match: false, score: 0, reason: 'Invalid verification response' }
  }
}

/**
 * Generate a textual facial descriptor for a registration selfie.
 * This is stored for audit purposes and complements the reference selfie.
 * Returns null if no face is detected.
 */
export async function generateFaceDescriptor(selfie: string): Promise<string | null> {
  const zai = await getZai()
  const prompt = `Describe this person's face for biometric identification in a concise structured format. Focus on immutable features only. If no face is visible, return {"no_face": true}. Respond with ONLY JSON, no markdown:
{"face_shape":"oval|round|square|heart|long","eye_shape":"almond|round|hooded|monolid|downturned|upturned","eye_color":"brown|black|hazel|green|blue|grey","nose":"straight|wide|narrow|button|aquiline","lip_shape":"full|thin|medium|wide","eyebrow":"thick|thin|arched|straight","skin_tone":"fair|light|medium|tan|deep","gender_estimate":"male|female|ambiguous","distinctive":"<brief notable feature or 'none'>"}`
  try {
    const response = await zai.chat.completions.createVision({ model: 'glm-4v',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: selfie } },
          ],
        },
      ],
      thinking: { type: 'disabled' },
    })
    const raw = response.choices[0]?.message?.content || ''
    const m = raw.match(/\{[\s\S]*?\}/)
    if (!m) return null
    // Check if the VLM said no face
    try {
      const obj = JSON.parse(m[0])
      if (obj.no_face) return null
    } catch {}
    return m[0]
  } catch (e) {
    console.error('Face descriptor error:', e)
    return null
  }
}

/**
 * Quick check whether an image contains a detectable face.
 * Used to validate registration selfies before saving.
 */
export async function detectFace(selfie: string): Promise<boolean> {
  const zai = await getZai()
  try {
    const response = await zai.chat.completions.createVision({ model: 'glm-4v',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Does this image contain a clearly visible human face? Reply with ONLY "yes" or "no".' },
            { type: 'image_url', image_url: { url: selfie } },
          ],
        },
      ],
      thinking: { type: 'disabled' },
    })
    const raw = (response.choices[0]?.message?.content || '').toLowerCase().trim()
    return raw.startsWith('yes')
  } catch (e) {
    console.error('Face detection error:', e)
    // Fail open — allow the image through rather than blocking all attendance
    return true
  }
}
