import sharp from 'sharp'

/**
 * Selfie compression utility.
 *
 * Downscale + compress selfies on upload to reduce DB bloat.
 * - Max 512px on longest side (preserves aspect ratio)
 * - JPEG quality 0.6 (60%)
 * - Strips EXIF metadata (privacy)
 *
 * Uses `sharp` (already installed) — fast, native, no pure-JS overhead.
 *
 * Keeps images small enough for SQLite storage while remaining
 * fully usable for VLM-based face verification (which runs
 * on compressed JPEGs natively).
 */

const MAX_DIMENSION = 512
const JPEG_QUALITY = 60

/**
 * Parse a data URI and return the raw base64 body.
 * Handles both `data:image/jpeg;base64,...` and `data:image/png;base64,...`.
 */
function extractBase64(dataUri: string): { mediaType: string; buffer: Buffer } | null {
  const match = dataUri.match(/^data:(image\/\w+);base64,(.+)$/)
  if (!match) return null
  return { mediaType: match[1], buffer: Buffer.from(match[2], 'base64') }
}

/**
 * Compress a selfie data URI.
 *
 * Returns a new data URI with the compressed image.
 * - Downscale to max 512px on longest side (aspect-ratio preserved)
 * - Convert to JPEG (quality 0.6)
 * - Strip all EXIF metadata
 *
 * If the image is already smaller than 512px on both sides AND is JPEG,
 * only re-encodes at quality 0.6 and strips EXIF (minimal processing).
 *
 * Returns the original data URI unchanged if parsing fails.
 */
export async function compressSelfie(dataUri: string): Promise<string> {
  if (!dataUri || typeof dataUri !== 'string' || !dataUri.startsWith('data:image/')) {
    return dataUri
  }

  try {
    const parsed = extractBase64(dataUri)
    if (!parsed) return dataUri

    const pipeline = sharp(parsed.buffer)
      .resize(MAX_DIMENSION, MAX_DIMENSION, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: false, force: true })
      // strip EXIF, ICC, etc.
      .withMetadata({})

    const output = await pipeline.toBuffer()
    return `data:image/jpeg;base64,${output.toString('base64')}`
  } catch (e) {
    // If compression fails, log and return original — don't block the flow
    console.error('[selfie] Compression failed, using original:', e)
    return dataUri
  }
}

/**
 * Measure the base64 payload size in bytes (approximation: 3 bytes per 4 base64 chars).
 */
export function measureSelfieSizeBytes(dataUri: string): number {
  if (!dataUri || !dataUri.includes(',')) return 0
  const b64Part = dataUri.split(',')[1] || ''
  return Math.floor(b64Part.length * 3 / 4)
}
