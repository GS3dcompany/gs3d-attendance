'use client'

import { ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from './auth-context'
import { LogoLockup } from './logo'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ThemeToggle } from './theme-toggle'
import { NotificationBell } from './notification-bell'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LogOut, ChevronDown } from 'lucide-react'

export interface NavItem { id: string; label: string; icon: React.ComponentType<{ className?: string }> }

interface Props {
  active: string
  onNavigate: (id: string) => void
  nav: NavItem[]
  children: ReactNode
}

function initials(name: string) {
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()
}

export function AppShell({ active, onNavigate, nav, children }: Props) {
  const { user, logout } = useAuth()
  return (
    <div className="min-h-screen flex flex-col bg-background mesh-bg">
      {/* Glass header */}
      <header className="sticky top-0 z-40 w-full border-b border-border/60 glass">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <LogoLockup height={32} />
          <div className="flex items-center gap-1.5">
            <NotificationBell />
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-10 px-2 gap-2 hover:bg-accent">
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">{user ? initials(user.name) : '?'}</AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:flex flex-col items-start leading-tight">
                    <span className="text-sm font-medium">{user?.name}</span>
                    <span className="text-[11px] text-muted-foreground">{user?.department || user?.email}</span>
                  </span>
                  <Badge variant="secondary" className={user?.role === 'ADMIN' ? 'bg-primary/15 text-primary border-primary/20 hidden sm:inline-flex' : 'hidden sm:inline-flex'}>
                    {user?.role === 'ADMIN' ? 'Admin' : 'Employee'}
                  </Badge>
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="flex flex-col">
                  <span>{user?.name}</span>
                  <span className="text-xs font-normal text-muted-foreground">{user?.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5 text-xs text-muted-foreground">
                  {user?.employeeId && <div>ID: {user.employeeId}</div>}
                  {user?.department && <div>Dept: {user.department}</div>}
                  {user?.designation && <div>Role: {user.designation}</div>}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
                  <LogOut className="h-4 w-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-0 md:flex-row">
        {/* Desktop sidebar */}
        <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:py-6 md:pl-6 md:pr-3">
          <nav className="flex flex-col gap-1">
            {nav.map((item) => {
              const Icon = item.icon
              const isActive = active === item.id
              return (
                <button key={item.id} onClick={() => onNavigate(item.id)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive ? 'bg-primary text-primary-foreground shadow-sm glow-primary' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}>
                  <Icon className="h-4.5 w-4.5 shrink-0" /> {item.label}
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Mobile tabs */}
        <div className="md:hidden border-b border-border/60 glass sticky top-16 z-30">
          <nav className="flex gap-1 overflow-x-auto px-3 py-2 scroll-thin">
            {nav.map((item) => {
              const Icon = item.icon
              const isActive = active === item.id
              return (
                <button key={item.id} onClick={() => onNavigate(item.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                  }`}>
                  <Icon className="h-4 w-4" /> {item.label}
                </button>
              )
            })}
          </nav>
        </div>

        <main className="flex-1 min-w-0 px-4 py-6 sm:px-6 md:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Sticky footer */}
      <footer className="mt-auto border-t border-border/60 glass">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} GS3D Printing — Enterprise Attendance System</p>
          <p className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" /> Liveness-verified · Secure
          </p>
        </div>
      </footer>
    </div>
  )
}
