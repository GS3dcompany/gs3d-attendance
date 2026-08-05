'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { apiFetch } from '@/lib/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { Settings as SettingsIcon, Check, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { DAYS } from './shared'

export function SettingsPage() {
  const [s, setS] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const load = useCallback(async () => { setLoading(true); try { const r = await apiFetch<any>('/api/settings'); setS(r) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  const save = async () => { setSaving(true); try { await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(s) }); toast.success('Settings saved') } catch (e: any) { toast.error(e?.message) } finally { setSaving(false) } }
  const upd = (k: string, v: any) => setS({ ...s, [k]: v })
  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-48" /><Skeleton className="h-[400px]" /></div>
  if (!s) return <Card><CardContent className="flex flex-col items-center py-12 text-muted-foreground"><SettingsIcon className="h-8 w-8 mb-2 opacity-40" /><p className="text-sm">Unable to load settings</p></CardContent></Card>
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Settings</h1><p className="text-sm text-muted-foreground mt-1">Configure attendance system settings</p></div>
      <div className="grid gap-4">
        <Card><CardHeader><CardTitle className="text-base">Office Hours</CardTitle></CardHeader><CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5"><Label>Start Time</Label><Input type="time" value={s.officeStartTime || '09:00'} onChange={e => upd('officeStartTime', e.target.value)} /></div>
            <div className="space-y-1.5"><Label>End Time</Label><Input type="time" value={s.officeEndTime || '18:00'} onChange={e => upd('officeEndTime', e.target.value)} /></div>
          </div>
          <div className="space-y-1.5"><Label>Late Threshold (minutes)</Label><Input type="number" min={1} max={120} value={s.lateThreshold ?? 15} onChange={e => upd('lateThreshold', parseInt(e.target.value) || 15)} /></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Features</CardTitle></CardHeader><CardContent className="space-y-4">
          <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Geolocation Tracking</p><p className="text-xs text-muted-foreground">Require location for check-in</p></div><Switch checked={!!s.geoEnabled} onCheckedChange={v => upd('geoEnabled', v)} /></div>
          <Separator /><div className="flex items-center justify-between"><div><p className="text-sm font-medium">Face Verification</p><p className="text-xs text-muted-foreground">Require selfie for check-in/out</p></div><Switch checked={!!s.faceEnabled} onCheckedChange={v => upd('faceEnabled', v)} /></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Work Week</CardTitle><CardDescription>Select working days</CardDescription></CardHeader><CardContent>
          <div className="grid grid-cols-7 gap-2">{DAYS.map((d, i) => (
            <button key={d} onClick={() => { const ww = [...(s.workWeek || [1,2,3,4,5])]; const idx = ww.indexOf(i); if (idx >= 0) ww.splice(idx, 1); else ww.push(i); ww.sort(); upd('workWeek', ww) }} className={`flex flex-col items-center gap-1 p-2 rounded-lg text-xs font-medium transition-all ${((s.workWeek || [1,2,3,4,5]).includes(i)) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}><span>{d}</span><Check className={`h-3 w-3 ${((s.workWeek || [1,2,3,4,5]).includes(i)) ? 'opacity-100' : 'opacity-0'}`} /></button>
          ))}</div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Company</CardTitle></CardHeader><CardContent className="space-y-4">
          <div className="space-y-1.5"><Label>Company Name</Label><Input value={s.companyName || ''} onChange={e => upd('companyName', e.target.value)} /></div>
        </CardContent></Card>
        <Button onClick={save} disabled={saving} className="w-full sm:w-auto">{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}Save Settings</Button>
      </div>
    </div>
  )
}
