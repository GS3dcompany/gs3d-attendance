'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Bell, CheckCheck, Trash2, Clock, AlertTriangle, CheckCircle2, Info } from 'lucide-react'

interface Notification {
  id: string
  title: string
  body: string | null
  type: string
  read: boolean
  createdAt: string
}

const ICONS: { [k: string]: React.ComponentType<{ className?: string }> } = {
  ATTENDANCE: CheckCircle2, LEAVE: Clock, WARNING: AlertTriangle, SUCCESS: CheckCircle2, INFO: Info,
}

export function NotificationBell() {
  const { user } = useAuth()
  const [items, setItems] = useState<Notification[]>([])
  const [unread, setUnread] = useState(0)
  const [open, setOpen] = useState(false)

  const load = useCallback(async () => {
    if (!user) return
    try {
      const { notifications, unread } = await apiFetch<{ notifications: Notification[]; unread: number }>('/api/notifications')
      setItems(notifications)
      setUnread(unread)
    } catch {
      // 401 will trigger auth:expired via apiFetch; silently stop here
    }
  }, [user])

  useEffect(() => {
    if (!user) {
      setItems([])
      setUnread(0)
      return
    }
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [load, user])

  const markAllRead = async () => {
    await apiFetch('/api/notifications', { method: 'POST', body: JSON.stringify({ action: 'markAllRead' }) })
    load()
  }

  const clearAll = async () => {
    await apiFetch('/api/notifications', { method: 'DELETE' })
    load()
  }

  if (!user) return null
  const time = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime()
    const m = Math.floor(diff / 60000)
    if (m < 1) return 'just now'
    if (m < 60) return `${m}m ago`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}h ago`
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <DropdownMenu open={open} onOpenChange={(o) => { setOpen(o); if (o && unread > 0) setTimeout(markAllRead, 800) }}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9 relative" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2.5">
          <DropdownMenuLabel className="p-0 text-sm font-semibold">Notifications</DropdownMenuLabel>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={markAllRead} disabled={unread === 0}>
              <CheckCheck className="h-3.5 w-3.5 mr-1" /> Read all
            </Button>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={clearAll} disabled={items.length === 0}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <DropdownMenuSeparator className="m-0" />
        <ScrollArea className="max-h-96">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <Bell className="h-6 w-6 mb-2 opacity-40" />
              <p className="text-xs">No notifications yet</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {items.map((n) => {
                const Icon = ICONS[n.type] || Info
                return (
                  <div key={n.id} className={`flex gap-2.5 px-3 py-2.5 ${!n.read ? 'bg-primary/5' : ''}`}>
                    <div className="mt-0.5"><Icon className="h-4 w-4 text-primary" /></div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium leading-tight">{n.title}</div>
                      {n.body && <div className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</div>}
                      <div className="text-[10px] text-muted-foreground mt-1">{time(n.createdAt)}</div>
                    </div>
                    {!n.read && <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />}
                  </div>
                )
              })}
            </div>
          )}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
