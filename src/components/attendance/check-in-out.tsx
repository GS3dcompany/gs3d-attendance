'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/client'
import { useAuth } from './auth-context'
import { LivenessSelfie } from './liveness-selfie'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import {
  LogIn, LogOut, Clock, CalendarDays, CheckCircle2, Camera, Timer, UserCircle,
  MapPin, Wifi, ShieldCheck, Home, ScanFace, BadgeCheck,
} from 'lucide-react'
import {
  type AttendanceStatus, STATUS_META, todayKey, formatTime, formatHours, formatMinutes,
  parseDateKey, isWeekend, type CalcInput,
} from '@/lib/attendance'
import { useGeolocation } from '@/hooks/use-geolocation'

interface TodayRecord {
  id: string; date: string; checkIn: string | null; checkOut: string | null;
  selfieIn: string | null; selfieOut: string | null; status: string;
  workHours: number | null; overtimeHours: number | null; lateMinutes: number | null;
  earlyExitMinutes: number | null; source: string | null;
  inLat: number | null; inLng: number | null; inAccuracy: number | null;
  faceVerifiedIn?: boolean; faceScoreIn?: number | null;
  faceVerifiedOut?: boolean; faceScoreOut?: number | null;
}

interface Settings { officeStart: string; officeEnd: string; lateThresholdMin: number; halfDayHours: number; fullDayHours: number; overtimeAfterHours: number; allowWfh: boolean; geolocationRequired: boolean; faceVerificationRequired: boolean; faceMatchThreshold: number }

export function CheckInOut() {
  const { user } = useAuth()
  const [record, setRecord] = useState<TodayRecord | null>(null)
  const [week, setWeek] = useState<TodayRecord[]>([])
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [mode, setMode] = useState<null | 'in' | 'out'>(null)
  const [wfh, setWfh] = useState(false)
  const [faceRegistered, setFaceRegistered] = useState<boolean | null>(null)
  const { geo, status: geoStatus, request: requestGeo } = useGeolocation()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [{ record: today }, { records }, cfg, face] = await Promise.all([
        apiFetch<{ record: TodayRecord | null }>('/api/attendance/today'),
        apiFetch<{ records: TodayRecord[] }>(`/api/attendance?month=${currentMonthKey()}`),
        apiFetch<{ config: Settings }>('/api/settings'),
        apiFetch<{ registered: boolean }>('/api/profile/registration-selfie'),
      ])
      setRecord(today)
      setSettings(cfg.config)
      setFaceRegistered(face.registered)
      const map = new Map(records.map((r) => [r.date, r]))
      const days: TodayRecord[] = []
      for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i)
        const key = todayKey(d)
        days.push(map.get(key) ?? { id: '', date: key, checkIn: null, checkOut: null, selfieIn: null, selfieOut: null, status: 'ABSENT', workHours: null, overtimeHours: null, lateMinutes: null, earlyExitMinutes: null, source: null, inLat: null, inLng: null, inAccuracy: null })
      }
      setWeek(days)
    } catch (e: any) { toast.error('Could not load attendance', { description: e?.message }) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const handleCapture = async (selfie: string, livenessToken: string) => {
    setBusy(true)
    setVerifying(true)
    try {
      const payload: { [k: string]: unknown } = { selfie, livenessToken }
      if (geo) { payload.lat = geo.lat; payload.lng = geo.lng; payload.accuracy = geo.accuracy }
      if (mode === 'in' && wfh) payload.mode = 'WFH'
      const url = mode === 'in' ? '/api/attendance/check-in' : '/api/attendance/check-out'
      const res = await apiFetch<{ record: TodayRecord; faceVerified?: boolean; faceScore?: number; autoRegistered?: boolean }>(url, { method: 'POST', body: JSON.stringify(payload) })
      setRecord(res.record)
      setMode(null)
      if (res.autoRegistered) {
        toast.success('Face registered & checked in', { description: 'Your first selfie was saved as your face reference.' })
        setFaceRegistered(true)
      } else if (res.faceVerified) {
        toast.success(mode === 'in' ? 'Checked in — face verified' : 'Checked out — face verified', {
          description: `Identity confirmed (${res.faceScore}% match). ${formatTime(res.record.checkIn)}${res.record.checkOut ? ' → ' + formatTime(res.record.checkOut) : ''}`,
        })
      } else {
        toast.success(mode === 'in' ? 'Checked in successfully' : 'Checked out successfully', {
          description: formatTime(res.record.checkIn) + (res.record.checkOut ? ' → ' + formatTime(res.record.checkOut) : ''),
        })
      }
      await load()
    } catch (e: any) {
      toast.error('Could not complete', { description: e?.message })
      // Re-throw so the LivenessSelfie dialog stays open for retry
      throw e
    } finally { setBusy(false); setVerifying(false) }
  }

  const openCapture = (m: 'in' | 'out') => {
    if (settings?.geolocationRequired && geoStatus !== 'granted') requestGeo()
    setMode(m)
  }

  const checkedIn = !!record?.checkIn
  const checkedOut = !!record?.checkOut
  const status = (record?.status as AttendanceStatus) || 'ABSENT'
  const meta = STATUS_META[status] || STATUS_META.ABSENT
  const todayDateStr = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">Check In / Out</h1>
          <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5"><CalendarDays className="h-3.5 w-3.5" /> {todayDateStr}</p>
        </div>
        <div className="text-sm text-muted-foreground flex items-center gap-1.5"><UserCircle className="h-4 w-4 text-primary" /> {user?.name}</div>
      </div>

      {/* Status card */}
      <Card className="overflow-hidden glass">
        <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${meta.badge} ring-1`}>
                {checkedIn ? <CheckCircle2 className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-muted-foreground">Today&apos;s status</div>
                <div className={`text-lg font-semibold ${meta.color}`}>{checkedIn ? meta.label : 'Not checked in'}</div>
                {settings && <div className="text-[11px] text-muted-foreground">Office: {settings.officeStart}–{settings.officeEnd} · Late after {settings.lateThresholdMin}m</div>}
              </div>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2">
              {checkedIn ? (
                <Button size="lg" variant={checkedOut ? 'secondary' : 'default'} disabled={busy || checkedOut} onClick={() => openCapture('out')} className="min-w-[150px] glow-primary">
                  {checkedOut ? <><CheckCircle2 className="h-4 w-4 mr-2" /> Done for today</> : <><LogOut className="h-4 w-4 mr-2" /> Check Out</>}
                </Button>
              ) : (
                <div className="flex flex-col items-stretch sm:items-end gap-2">
                  {settings?.allowWfh && (
                    <div className="flex items-center gap-2 text-xs">
                      <Switch id="wfh" checked={wfh} onCheckedChange={setWfh} />
                      <Label htmlFor="wfh" className="flex items-center gap-1 cursor-pointer"><Home className="h-3 w-3" /> Work from home</Label>
                    </div>
                  )}
                  <Button size="lg" disabled={busy} onClick={() => openCapture('in')} className="min-w-[150px] glow-primary">
                    <LogIn className="h-4 w-4 mr-2" /> Check In
                  </Button>
                </div>
              )}
              <span className="text-[11px] text-muted-foreground flex items-center gap-1"><Camera className="h-3 w-3" /> Liveness selfie verification</span>
            </div>
          </div>
        </div>
        <CardContent className="grid grid-cols-2 gap-3 p-5 pt-5 sm:grid-cols-4 sm:p-6">
          <Stat label="Check In" value={formatTime(record?.checkIn)} icon={<LogIn className="h-4 w-4 text-emerald-600" />} sub={record?.lateMinutes ? `${record.lateMinutes}m late` : 'On time'} />
          <Stat label="Check Out" value={formatTime(record?.checkOut)} icon={<LogOut className="h-4 w-4 text-rose-600" />} sub={record?.earlyExitMinutes ? `${record.earlyExitMinutes}m early` : '—'} />
          <Stat label="Work Hours" value={formatHours(record?.workHours)} icon={<Timer className="h-4 w-4 text-primary" />} sub={record?.overtimeHours ? `${record.overtimeHours}h OT` : '—'} />
          <Stat label="Location" value={geo ? `${geo.lat.toFixed(3)}, ${geo.lng.toFixed(3)}` : record?.inLat ? `${record.inLat.toFixed(3)}, ${record.inLng?.toFixed(3)}` : '—'} icon={<MapPin className="h-4 w-4 text-sky-600" />} sub={record?.inAccuracy ? `±${Math.round(record.inAccuracy)}m` : geoStatus === 'granted' ? 'Captured' : 'Optional'} />
        </CardContent>
      </Card>

      {/* Selfie + weekly */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="glass">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Camera className="h-4 w-4 text-primary" /> Today&apos;s Selfie</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-2 gap-3"><Skeleton className="aspect-[3/4] rounded-lg" /><Skeleton className="aspect-[3/4] rounded-lg" /></div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <SelfieThumb label="Check In" data={record?.selfieIn} time={record?.checkIn} />
                <SelfieThumb label="Check Out" data={record?.selfieOut} time={record?.checkOut} />
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><CalendarDays className="h-4 w-4 text-primary" /> Last 7 Days</CardTitle></CardHeader>
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-7 gap-2">{Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="aspect-square rounded-lg" />)}</div>
            ) : (
              <div className="grid grid-cols-7 gap-2">
                {week.map((d, i) => {
                  const date = parseDateKey(d.date)
                  const weekend = isWeekend(date, new Set([1,2,3,4,5]))
                  const st = (d.status as AttendanceStatus) || 'ABSENT'
                  const m = d.checkIn ? STATUS_META[st] : (weekend ? null : STATUS_META.ABSENT)
                  return (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div className="text-[10px] font-medium text-muted-foreground">{date.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2)}</div>
                      <div title={d.date} className={`flex aspect-square w-full items-center justify-center rounded-lg text-[11px] font-semibold ${d.checkIn ? `${m?.badge} ring-1` : weekend ? 'bg-muted text-muted-foreground' : 'bg-rose-50 text-rose-600 ring-1 ring-rose-100 dark:bg-rose-950/30 dark:text-rose-400'}`}>{date.getDate()}</div>
                    </div>
                  )
                })}
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              {(['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'OVERTIME'] as AttendanceStatus[]).map((s) => (
                <span key={s} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${STATUS_META[s].dot}`} /> {STATUS_META[s].label}</span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Face registration banner */}
      {settings?.faceVerificationRequired && faceRegistered === false && !record?.checkIn && (
        <Card className="glass border-amber-300 dark:border-amber-800">
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-950/40"><ScanFace className="h-5 w-5 text-amber-600" /></div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">Face not yet registered</div>
              <div className="text-xs text-muted-foreground">Your first check-in selfie will be saved as your face reference for all future verification.</div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Face verification result for today */}
      {record?.checkIn && (record.faceVerifiedIn || record.faceVerifiedOut) && (
        <Card className="glass">
          <CardContent className="flex flex-wrap items-center gap-3 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-950/40"><BadgeCheck className="h-5 w-5 text-emerald-600" /></div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">Face verification completed</div>
              <div className="text-xs text-muted-foreground">
                Check-in{record.faceScoreIn != null ? `: ${record.faceScoreIn}% match` : ''}{record.faceVerifiedOut ? ` · Check-out${record.faceScoreOut != null ? `: ${record.faceScoreOut}% match` : ''}` : ''}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Security info */}
      <Card className="glass">
        <CardContent className="flex flex-col sm:flex-row gap-3 p-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><ScanFace className="h-4 w-4 text-primary" /> AI face verification</span>
          <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Liveness detected</span>
          <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-sky-600" /> GPS captured</span>
          <span className="flex items-center gap-1.5"><Wifi className="h-4 w-4 text-primary" /> IP & device logged</span>
          <span className="flex items-center gap-1.5 ml-auto"><ShieldCheck className="h-4 w-4" /> Audit-logged</span>
        </CardContent>
      </Card>

      <LivenessSelfie
        open={mode !== null}
        title={mode === 'in' ? 'Check In — Live Selfie' : 'Check Out — Live Selfie'}
        description={verifying ? 'Verifying your face against your registration…' : 'Liveness check first, then your face is verified against your registered photo.'}
        onClose={() => !busy && setMode(null)}
        onCapture={handleCapture}
      />
    </div>
  )
}

function Stat({ label, value, icon, sub }: { label: string; value: string; icon: React.ReactNode; sub?: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">{icon} {label}</div>
      <div className="mt-1 text-base sm:text-xl font-semibold tracking-tight truncate">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  )
}

function SelfieThumb({ label, data, time }: { label: string; data: string | null | undefined; time: string | null | undefined }) {
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-medium text-muted-foreground flex items-center justify-between"><span>{label}</span><span>{formatTime(time)}</span></div>
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg border border-border bg-muted">
        {data ? <img src={data} alt={`${label} selfie`} className="h-full w-full object-cover" /> : (
          <div className="flex h-full w-full flex-col items-center justify-center text-muted-foreground/60"><Camera className="h-6 w-6 mb-1" /><span className="text-[11px]">No selfie</span></div>
        )}
      </div>
    </div>
  )
}

function currentMonthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
