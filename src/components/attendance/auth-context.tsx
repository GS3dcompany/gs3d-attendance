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
  const logoutRef = useRef<() => Promise<void>>()
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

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

  // Listen for global auth:expired events (dispatched by apiFetch on 401)
  useEffect(() => {
    const onExpired = () => {
      setUser(null)
      setLoading(false)
    }
    window.addEventListener('auth:expired', onExpired)
    return () => window.removeEventListener('auth:expired', onExpired)
  }, [])

  const login = useCallback(async (email: string, password: string, remember = false) => {
    const { user } = await apiFetch<{ user: CurrentUser }>('/api/auth/login', {
      method: 'POST', body: JSON.stringify({ email, password, remember }),
    })
    setUser(user)
    return user
  }, [])

  const logout = useCallback(async () => {
    try { await apiFetch('/api/auth/logout', { method: 'POST' }) } catch {}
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
