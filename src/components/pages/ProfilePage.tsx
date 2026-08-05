'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@/components/attendance/auth-context'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { KeyRound, Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { ini, relT, fmt } from './shared'

export function ProfilePage() {
  const { user } = useAuth()
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [pwOpen, setPwOpen] = useState(false)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<any>('/api/profile'); setProfile(r) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-[400px]" /></div>
  const p = profile?.user || user
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Profile</h1><p className="text-sm text-muted-foreground mt-1">Your account details</p></div>
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1"><CardContent className="p-6 flex flex-col items-center text-center">
          <div className="relative mb-4"><Avatar className="h-24 w-24"><AvatarFallback className="text-2xl font-bold bg-primary/15 text-primary">{p ? ini(p.name) : '?'}</AvatarFallback></Avatar><div className="absolute -bottom-1 -right-1 rounded-full bg-emerald-500 p-1"><Check className="h-3 w-3 text-white" /></div></div>
          <h2 className="text-lg font-semibold">{p?.name}</h2>
          <p className="text-sm text-muted-foreground">{p?.email}</p>
          <div className="flex flex-wrap gap-1.5 mt-3 justify-center">
            <Badge variant="outline" className={`text-xs ${p?.role === 'ADMIN' ? 'bg-primary/15 text-primary border-primary/20' : p?.role === 'FREELANCER' ? 'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/20' : ''}`}>{p?.role === 'FREELANCER' ? 'Freelancer' : p?.role}</Badge>
            {p?.department && <Badge variant="secondary">{p.department}</Badge>}
            {p?.designation && <Badge variant="secondary">{p.designation}</Badge>}
          </div>
          {p?.employeeId && <p className="text-xs text-muted-foreground mt-3">Employee ID: {p.employeeId}</p>}
          <Separator className="my-4" />
          <div className="w-full space-y-3 text-left">
            <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Face Registration</span><Badge variant="outline" className={profile?.user?.faceRegistered ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}>{profile?.user?.faceRegistered ? 'Registered' : 'Not Registered'}</Badge></div>
            <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Last Active</span><span className="font-medium">{p?.lastActiveAt ? relT(p.lastActiveAt) : 'Never'}</span></div>
          </div>
          <Button variant="outline" className="w-full mt-4" onClick={() => setPwOpen(true)}><KeyRound className="h-4 w-4 mr-2" />Change Password</Button>
        </CardContent></Card>
        <Card className="lg:col-span-2"><CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader><CardContent>
          <div className="grid sm:grid-cols-2 gap-4">
            {[{ l: 'Full Name', v: p?.name }, { l: 'Email', v: p?.email }, { l: 'Role', v: p?.role }, { l: 'Department', v: p?.department || '—' }, { l: 'Designation', v: p?.designation || '—' }, { l: 'Employee ID', v: p?.employeeId || '—' }, { l: 'Joined', v: p?.createdAt ? fmt(p.createdAt) : '—' }].map(x => (
              <div key={x.l} className="space-y-1"><p className="text-xs text-muted-foreground uppercase tracking-wider">{x.l}</p><p className="text-sm font-medium">{x.v}</p></div>
            ))}
          </div>
        </CardContent></Card>
      </div>
      <ChangePwDialog open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  )
}

function ChangePwDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [cur, setCur] = useState('')
  const [nw, setNw] = useState('')
  const [cf, setCf] = useState('')
  const [saving, setSaving] = useState(false)
  const submit = async (e: React.FormEvent) => { e.preventDefault(); if (nw !== cf) { toast.error('Passwords do not match'); return }; setSaving(true); try { await apiFetch('/api/profile/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: cur, newPassword: nw }) }); toast.success('Password changed'); onClose() } catch (e: any) { toast.error(e?.message) } finally { setSaving(false) } }
  useEffect(() => { if (open) { setCur(''); setNw(''); setCf('') } }, [open])
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Change Password</DialogTitle></DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5"><Label>Current Password</Label><Input type="password" value={cur} onChange={e => setCur(e.target.value)} required /></div>
          <div className="space-y-1.5"><Label>New Password</Label><Input type="password" value={nw} onChange={e => setNw(e.target.value)} required minLength={6} /></div>
          <div className="space-y-1.5"><Label>Confirm New Password</Label><Input type="password" value={cf} onChange={e => setCf(e.target.value)} required minLength={6} /></div>
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : 'Change'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}