import { NextResponse } from 'next/server'
import { HttpError } from './auth'

// Next.js 16 passes params as a Promise that must be awaited.
// Use a permissive context type so handlers can `await params`.
type Ctx = { params: Promise<{ [k: string]: string }> }

export function apiHandler(
  handler: (req: Request, ctx: Ctx) => Promise<Response> | Response
) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await handler(req, ctx)
    } catch (err) {
      if (err instanceof HttpError) {
        const headers: Record<string, string> = {}
        // Attach Retry-After header for rate-limit errors (429)
        if (err.status === 429 && (err as any).retryAfter) {
          headers['Retry-After'] = String((err as any).retryAfter)
        }
        return NextResponse.json({ error: err.message }, { status: err.status, headers })
      }
      console.error('API error:', err)
      const message = err instanceof Error ? err.message : 'Internal server error'
      return NextResponse.json({ error: message }, { status: 500 })
    }
  }
}
