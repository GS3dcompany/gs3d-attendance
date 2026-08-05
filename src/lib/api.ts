import { NextResponse } from 'next/server'
import { HttpError } from './auth'

type Ctx = { params: Record<string, string> }

export function apiHandler(
  handler: (req: Request, ctx: Ctx) => Promise<Response> | Response
) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await handler(req, ctx)
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status })
      }
      console.error('API error:', err)
      const message = err instanceof Error ? err.message : 'Internal server error'
      return NextResponse.json({ error: message }, { status: 500 })
    }
  }
}

// For handlers that don't need the request (e.g. GET with no body)
export function apiGet(handler: () => Promise<Response> | Response) {
  return apiHandler(async () => handler())
}
