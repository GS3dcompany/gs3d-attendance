// Client-side fetch wrapper that sends credentials and parses JSON.
// Supports dual auth: cookies (default) + bearer token fallback (for iframe/sandboxed envs).

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// In-memory token store (survives across renders, cleared on page reload/logout)
let _token: string | null = null
let _tokenSource: 'bearer' | 'cookie' | null = null

export function setAuthToken(token: string) {
  _token = token
  _tokenSource = 'bearer'
}

export function clearAuthToken() {
  _token = null
  _tokenSource = null
}

export function getAuthToken(): string | null {
  return _token
}

export async function apiFetch<T = any>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const headers = new Headers(options?.headers)

  // If we have a bearer token, always include it as a reliable fallback
  if (_token) {
    headers.set('Authorization', `Bearer ${_token}`)
  }

  // Set Content-Type for JSON bodies
  if (options?.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const res = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers,
  })

  const text = await res.text()
  let data: any = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!res.ok) {
    // Only dispatch auth:expired for 401s on non-auth endpoints.
    // A 401 on /api/auth/login means wrong credentials, not session expiry.
    if (res.status === 401 && typeof window !== 'undefined' && !url.startsWith('/api/auth/')) {
      window.dispatchEvent(new CustomEvent('auth:expired'))
    }
    const message =
      (data && typeof data === 'object' && data.error) ||
      (typeof data === 'string' && data) ||
      `Request failed (${res.status})`
    throw new ApiError(res.status, message)
  }
  return data as T
}
