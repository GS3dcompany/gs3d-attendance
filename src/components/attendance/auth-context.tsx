'use client'

import { createContext, useContext, useEffect, useState, useCallback, ReactNode, useRef } from 'react'
import { apiFetch } from '@/lib/client'
import type { Role } from '@/lib/auth'

export interface CurrentUser {
  id: string
  name: string
  email: string
  role: Role
  employeeId: string | null
  departmentId: string | null
  department: string | null
  designation: string | null
  shiftId: string | null
}

interface AuthCtx {
  user: CurrentUser | null
  loading: boolean
  login: (email: string, password: string, remember?: boolean) => Promise<CurrentUser>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const Ctx = createContext<AuthCtx | undefined>(undefined)
const INACTIVITY_MS = 15 * 60 * 1000 // 15 min auto logout

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null)
  const [loading, setLoading] = useState(true)
  const logoutRef = useRef<(() => Promise<void>) | null>(null)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Track the most recent login timestamp so we can ignore stale 401s
  // that were triggered by requests issued BEFORE the user logged in.
  const loginAtRef = useRef<number>(0)
  // Debounce auth:expired re-checks so a burst of 401s only triggers one /me call
  const expiredDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Track current user state for the event listener (avoids stale closure)
  const userRef = useRef<CurrentUser | null>(null)
  // Keep userRef in sync
  useEffect(() => { userRef.current = user }, [user])

  const refresh = useCallback(async () => {
    try {
      const { user } = await apiFetch<{ user: CurrentUser | null }>('/api/auth/me')
      setUser(user)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  // Listen for global auth:expired events (dispatched by apiFetch on 401).
  // Instead of blindly logging out, re-verify with the server. This prevents
  // a race condition where a stale 401 (from a request issued before login)
  // arrives just after login and logs the user out.
  useEffect(() => {
    const onExpired = () => {
      // If the user just logged in very recently (within 5s), ignore stale 401s
      // that were triggered by requests issued BEFORE the user logged in.
      if (loginAtRef.current && Date.now() - loginAtRef.current < 5000) {
        return
      }
      // If the user is already logged out (on login page), don't bother
      // re-verifying — there's nothing to expire.
      if (!userRef.current) {
        setLoading(false)
        return
      }
      // Debounce: if multiple 401s arrive in quick succession, only re-verify once
      if (expiredDebounceRef.current) clearTimeout(expiredDebounceRef.current)
      expiredDebounceRef.current = setTimeout(() => {
        refresh()
      }, 300)
    }
    window.addEventListener('auth:expired', onExpired)
    return () => {
      window.removeEventListener('auth:expired', onExpired)
      if (expiredDebounceRef.current) clearTimeout(expiredDebounceRef.current)
    }
  }, [refresh])

  const login = useCallback(async (email: string, password: string, remember = false) => {
    const { user } = await apiFetch<{ user: CurrentUser }>('/api/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password, remember }),
    })
    // Record login timestamp so stale 401s in the next 5s are ignored
    loginAtRef.current = Date.now()
    setUser(user)
    return user
  }, [])

  const logout = useCallback(async () => {
    try { await apiFetch('/api/auth/logout', { method: 'POST' }) } catch {}
    loginAtRef.current = 0
    setUser(null)
  }, [])
  logoutRef.current = logout

  // Inactivity auto-logout
  const resetIdle = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => {
      if (logoutRef.current) logoutRef.current()
    }, INACTIVITY_MS)
  }, [])

  useEffect(() => {
    if (!user) return
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll']
    events.forEach((e) => window.addEventListener(e, resetIdle, { passive: true }))
    resetIdle()
    return () => {
      events.forEach((e) => window.removeEventListener(e, resetIdle))
      if (idleTimer.current) clearTimeout(idleTimer.current)
    }
  }, [user, resetIdle])

  return <Ctx.Provider value={{ user, loading, login, logout, refresh }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
