// Client-side fetch wrapper that sends credentials and parses JSON.
// On 401, dispatches a global "auth:expired" event so the AuthProvider
// can re-validate the session and redirect to login if needed.

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function apiFetch<T = any>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers: {
      ...(options?.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...options?.headers,
    },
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
    if (res.status === 401 && typeof window !== 'undefined') {
      // Notify the auth provider that the session expired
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
