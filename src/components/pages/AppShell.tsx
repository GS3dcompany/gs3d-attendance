'use client'

import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '@/components/attendance/auth-context'
import { LogoLockup } from '@/components/attendance/logo'
import { ThemeToggle } from '@/components/attendance/theme-toggle'
import { NotificationBell } from '@/components/attendance/notification-bell'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { ChevronLeft, ChevronRight, ChevronDown, MoreVertical, Settings as SettingsIcon, UserCircle, LogOut } from 'lucide-react'
import { ini } from './shared'
import type { NavItem } from './shared'

export function AppShell({ active, onNav, nav, children }: { active: string; onNav: (id: string) => void; nav: NavItem[]; children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  // For mobile: show at most 5 tabs in bottom bar; overflow into "More" menu
  const maxMobileTabs = 5
  const mobileNav = nav.slice(0, maxMobileTabs)
  const moreNav = nav.slice(maxMobileTabs)
  const isMoreActive = moreNav.some(n => n.id === active)

  return (
    <div className="h-[100dvh] flex flex-col bg-background mesh-bg overflow-hidden">
      {/* ── Header ── */}
      <header className="sticky top-0 z-40 w-full border-b border-border/60 glass shrink-0">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <LogoLockup height={28} />
          <div className="flex items-center gap-1">
            <NotificationBell /><ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" className="h-9 px-2 gap-2"><Avatar className="h-7 w-7"><AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">{user ? ini(user.name) : '?'}</AvatarFallback></Avatar><span className="hidden sm:flex flex-col items-start leading-tight"><span className="text-sm font-medium max-w-[120px] truncate">{user?.name}</span><span className="text-[10px] text-muted-foreground">{user?.department || user?.email}</span></span><Badge variant="secondary" className={`hidden sm:inline-flex ${user?.role === 'ADMIN' ? 'bg-primary/15 text-primary border-primary/20' : user?.role === 'FREELANCER' ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/20' : ''}`}>{user?.role === 'ADMIN' ? 'Admin' : user?.role === 'FREELANCER' ? 'Freelancer' : user?.role === 'MANAGER' ? 'Manager' : 'Employee'}</Badge><ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel><span>{user?.name}</span><span className="text-xs font-normal text-muted-foreground block">{user?.email}</span></DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onNav('profile')}><UserCircle className="h-4 w-4 mr-2" />Profile</DropdownMenuItem>
                {user?.role === 'ADMIN' && <DropdownMenuItem onClick={() => onNav('settings')}><SettingsIcon className="h-4 w-4 mr-2" />Settings</DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive"><LogOut className="h-4 w-4 mr-2" />Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* ── Body ── */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop sidebar */}
        <aside className={`hidden lg:flex flex-col border-r border-border/40 bg-card/50 backdrop-blur-sm transition-all duration-300 ${collapsed ? 'w-16' : 'w-56'} shrink-0`}>
          <div className="flex-1 py-4 overflow-y-auto scroll-thin">
            <nav className="flex flex-col gap-0.5 px-2">{nav.map(item => { const Ic = item.icon; const a = active === item.id; return (
              <TooltipProvider key={item.id} delayDuration={0}><Tooltip><TooltipTrigger asChild><button onClick={() => onNav(item.id)} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all w-full ${collapsed ? 'justify-center px-2' : ''} ${a ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'}`}><Ic className="h-4.5 w-4.5 shrink-0" />{!collapsed && <span className="truncate">{item.label}</span>}</button></TooltipTrigger>{collapsed && <TooltipContent side="right" className="text-xs">{item.label}</TooltipContent>}</Tooltip></TooltipProvider>) })}</nav>
          </div>
          <div className="border-t border-border/40 p-2"><button onClick={() => setCollapsed(c => !c)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-accent w-full" style={collapsed ? { justifyContent: 'center' } : {}}>{collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" />Collapse</>}</button></div>
        </aside>

        {/* Main scrollable content */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="px-4 py-5 sm:px-6 pb-24 lg:pb-6">
            <AnimatePresence mode="wait"><motion.div key={active} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18, ease: 'easeOut' }}>{children}</motion.div></AnimatePresence>
          </div>
        </main>
      </div>

      {/* ── Mobile Bottom Tab Bar ── */}
      <nav className="lg:hidden sticky bottom-0 z-40 border-t border-border/60 glass shrink-0 safe-area-bottom">
        <div className="flex items-center justify-around px-1 py-1">
          {mobileNav.map(item => { const Ic = item.icon; const a = active === item.id; return (
            <button key={item.id} onClick={() => onNav(item.id)} className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 min-w-[56px] transition-colors ${a ? 'text-primary' : 'text-muted-foreground active:text-foreground'}`}>
              <Ic className={`h-5 w-5 ${a ? 'text-primary' : ''}`} />
              <span className={`text-[10px] leading-tight font-medium truncate max-w-[64px] ${a ? 'text-primary' : ''}`}>{item.label.split(' ')[0]}</span>
            </button>
          )})}
          {/* More menu for overflow items */}
          {moreNav.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><button className={`flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 min-w-[56px] transition-colors ${isMoreActive ? 'text-primary' : 'text-muted-foreground active:text-foreground'}`}>
                <MoreVertical className="h-5 w-5" />
                <span className="text-[10px] leading-tight font-medium">More</span>
              </button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" side="top" className="w-48 mb-2">
                {moreNav.map(item => { const Ic = item.icon; const a = active === item.id; return (
                  <DropdownMenuItem key={item.id} onClick={() => onNav(item.id)} className={a ? 'bg-accent' : ''}><Ic className="h-4 w-4 mr-2" />{item.label}</DropdownMenuItem>
                )})}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {/* Footer text inside bottom bar on mobile */}
        <div className="text-center py-0.5 text-[9px] text-muted-foreground/60">\u00a9 {new Date().getFullYear()} GS3D Printing \u00b7 Secure</div>
      </nav>

      {/* ── Desktop Footer (hidden on mobile since bottom bar replaces it) ── */}
      <footer className="hidden lg:block mt-auto border-t border-border/60 glass shrink-0"><div className="flex items-center justify-between px-6 py-3 text-xs text-muted-foreground max-w-7xl mx-auto"><p>\u00a9 {new Date().getFullYear()} GS3D Printing \u2014 Enterprise Attendance System</p><p className="flex items-center gap-1.5"><span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />Liveness-verified \u00b7 Secure</p></div></footer>
    </div>
  )
}
