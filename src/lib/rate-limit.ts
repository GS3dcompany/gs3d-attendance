import { HttpError } from './auth'

/**
 * In-memory sliding-window rate limiter.
 * Each bucket stores an array of timestamps; entries older than the window are pruned on every check.
 * Designed to be imported as a singleton — the Map persists for the lifetime of the Next.js server process.
 */

interface Bucket {
  timestamps: number[]
}

const store = new Map<string, Bucket>()

// Prune stale buckets every 5 minutes to prevent unbounded memory growth
const PRUNE_INTERVAL = 5 * 60 * 1000
let lastPrune = Date.now()

function prune() {
  const now = Date.now()
  if (now - lastPrune < PRUNE_INTERVAL) return
  lastPrune = now
  for (const [key, bucket] of store) {
    // Remove entries older than the max window (1 hour)
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < 3600_000)
    if (bucket.timestamps.length === 0) store.delete(key)
  }
}

export interface RateLimitOptions {
  /** Maximum number of requests allowed in the window (default: 5) */
  maxRequests?: number
  /** Window duration in milliseconds (default: 15 minutes) */
  windowMs?: number
  /** Error message when rate limited */
  message?: string
}

/**
 * Check (and record) a rate limit for the given key (typically IP + endpoint).
 * Throws HttpError(429) if the limit is exceeded.
 * Returns the remaining hits and reset time if under limit.
 */
export function rateLimit(key: string, opts?: RateLimitOptions): { remaining: number; resetIn: number } {
  prune()

  const maxRequests = opts?.maxRequests ?? 5
  const windowMs = opts?.windowMs ?? 15 * 60 * 1000
  const message = opts?.message ?? 'Too many requests. Please try again later.'

  const now = Date.now()
  let bucket = store.get(key)

  if (!bucket) {
    bucket = { timestamps: [] }
    store.set(key, bucket)
  }

  // Remove timestamps outside the sliding window
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs)

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0]
    const retryAfterSec = Math.ceil((oldest + windowMs - now) / 1000)
    const err = new HttpError(429, message)
    // Attach Retry-After info for the caller to set as a header
    ;(err as any).retryAfter = retryAfterSec
    throw err
  }

  // Record this request
  bucket.timestamps.push(now)
  const remaining = maxRequests - bucket.timestamps.length
  const resetIn = Math.ceil((bucket.timestamps[0] + windowMs - now) / 1000)

  return { remaining, resetIn }
}

/**
 * Apply rate-limiting as middleware for an API route.
 * Usage inside an apiHandler: `await rateLimitByIp(req, '/api/auth/login')`
 *
 * This function throws HttpError(429) if limit is exceeded, or returns void otherwise.
 */
export function rateLimitByIp(req: Request, endpoint: string, opts?: RateLimitOptions) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'

  const key = `${ip}:${endpoint}`
  return rateLimit(key, opts)
}
