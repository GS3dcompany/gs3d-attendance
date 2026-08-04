'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { Settings as SettingsIcon, Save, Loader2, Clock, ScanFace } from 'lucide-react'

interface Config {
  officeStart: string; officeEnd: string; lateThresholdMin: number; halfDayHours: number;
  fullDayHours: number; overtimeAfterHours: number; workWeek: string; allowWfh: boolean; geolocationRequired: boolean;
  faceVerificationRequired: boolean; faceMatchThreshold: number;
}

const DAYS = [{ d: '1', label: 'Mon' }, { d: '2', label: 'Tue' }, { d: '3', label: 'Wed' }, { d: '4', label: 'Thu' }, { d: '5', label: 'Fri' }, { d: '6', label: 'Sat' }, { d: '7', label: 'Sun' }]

export function SettingsPanel() {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => { setLoading(true); try { const { config } = await apiFetch<{ config: Config }>('/api/settings'); setCfg(config) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])

  const toggleDay = (d: string) => {
    if (!cfg) return
    const set = new Set(cfg.workWeek.split(',').filter(Boolean))
    if (set.has(d)) set.delete(d); else set.add(d)
    setCfg({ ...cfg, workWeek: Array.from(set).join(',') })
  }

  const save = async () => {
    if (!cfg) return; setSaving(true)
    try { await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify(cfg) }); toast.success('Settings saved') }
    catch (e: any) { toast.error(e?.message) } finally { setSaving(false) }
  }

  if (loading || !cfg) return <div className="space-y-6"><Skeleton className="h-8 w-48" /><Skeleton className="h-64 rounded-xl" /></div>

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Attendance Settings</h1><p className="text-sm text-muted-foreground mt-0.5">Configure office timing, late rules, and policies.</p></div>
        <Button onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />} Save</Button>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /> Office Timing</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Office Start</Label><Input type="time" value={cfg.officeStart} onChange={(e) => setCfg({ ...cfg, officeStart: e.target.value })} /></div><div className="space-y-1.5"><Label>Office End</Label><Input type="time" value={cfg.officeEnd} onChange={(e) => setCfg({ ...cfg, officeEnd: e.target.value })} /></div></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Late threshold (min)</Label><Input type="number" value={cfg.lateThresholdMin} onChange={(e) => setCfg({ ...cfg, lateThresholdMin: Number(e.target.value) })} /></div><div className="space-y-1.5"><Label>Full day hours</Label><Input type="number" step="0.5" value={cfg.fullDayHours} onChange={(e) => setCfg({ ...cfg, fullDayHours: Number(e.target.value) })} /></div></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label>Half-day hours</Label><Input type="number" step="0.5" value={cfg.halfDayHours} onChange={(e) => setCfg({ ...cfg, halfDayHours: Number(e.target.value) })} /></div><div className="space-y-1.5"><Label>Overtime after (hours)</Label><Input type="number" step="0.5" value={cfg.overtimeAfterHours} onChange={(e) => setCfg({ ...cfg, overtimeAfterHours: Number(e.target.value) })} /></div></div>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Working Days</CardTitle></CardHeader><CardContent><div className="flex flex-wrap gap-2">{DAYS.map((day) => { const on = cfg.workWeek.split(',').includes(day.d); return <button key={day.d} type="button" onClick={() => toggleDay(day.d)} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'}`}>{day.label}</button> })}</div></CardContent></Card>
          <Card className="glass"><CardHeader className="pb-3"><CardTitle className="text-base">Policies</CardTitle></CardHeader><CardContent className="space-y-4">
            <div className="flex items-center justify-between"><div><Label>Allow Work From Home</Label><p className="text-xs text-muted-foreground">Employees can mark attendance as WFH</p></div><Switch checked={cfg.allowWfh} onCheckedChange={(v) => setCfg({ ...cfg, allowWfh: v })} /></div>
            <div className="flex items-center justify-between"><div><Label>Require Geolocation</Label><p className="text-xs text-muted-foreground">GPS location required at check-in</p></div><Switch checked={cfg.geolocationRequired} onCheckedChange={(v) => setCfg({ ...cfg, geolocationRequired: v })} /></div>
          </CardContent></Card>
          <Card className="glass border-primary/30"><CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ScanFace className="h-4 w-4 text-primary" /> AI Face Verification</CardTitle></CardHeader><CardContent className="space-y-4">
            <div className="flex items-center justify-between"><div><Label>Require face verification</Label><p className="text-xs text-muted-foreground">Live selfie is compared to the registered face reference</p></div><Switch checked={cfg.faceVerificationRequired} onCheckedChange={(v) => setCfg({ ...cfg, faceVerificationRequired: v })} /></div>
            <div className="space-y-1.5"><Label>Match confidence threshold: {cfg.faceMatchThreshold}%</Label><input type="range" min={40} max={95} step={5} value={cfg.faceMatchThreshold} onChange={(e) => setCfg({ ...cfg, faceMatchThreshold: Number(e.target.value) })} className="w-full accent-primary" /><p className="text-xs text-muted-foreground">Higher = stricter identity checks. 70% recommended.</p></div>
          </CardContent></Card>
        </div>
      </div>
    </div>
  )
}
