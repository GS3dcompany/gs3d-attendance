'use client'

import { createContext, useContext } from 'react'

interface NavCtx {
  go: (id: string) => void
  active: string
}

const Ctx = createContext<NavCtx | undefined>(undefined)

export function NavProvider({ go, active, children }: { go: (id: string) => void; active: string; children: React.ReactNode }) {
  return <Ctx.Provider value={{ go, active }}>{children}</Ctx.Provider>
}

export function useRouter() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useRouter must be used within NavProvider')
  return ctx
}
