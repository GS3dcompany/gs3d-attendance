'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { useAuth } from '@/components/attendance/auth-context'
import { SelfieCapture } from '@/components/attendance/selfie-capture'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Loader2, CheckCircle2, Camera, Calendar, Briefcase } from 'lucide-react'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/client'
import { fmtT, fmtH } from './shared'
import type { AttRec } from './shared'

export function CheckInOutPage() {
  const { user } = useAuth()
  const [rec, setRec] = useState<AttRec | null>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [camOpen, setCamOpen] = useState(false)
  const [camAct, setCamAct] = useState<'in' | 'out'>('in')
  const [hrs, setHrs] = useState(0)
  const tRef = useRef<ReturnType<typeof setInterval>>(null)
  const load = useCallback(async () => { try { const r = await apiFetch<{ record: AttRec | null }>('/api/attendance/today'); setRec(r.record) } catch {} finally { setLoading(false) } }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (rec?.checkIn && !rec?.checkOut) { const calc = () => setHrs((Date.now() - new Date(rec.checkIn!).getTime()) / 3600000); calc(); tRef.current = setInterval(calc, 1000); return () => { if (tRef.current) clearInterval(tRef.current) } }
    else if (rec?.checkIn && rec?.checkOut) setHrs((new Date(rec.checkOut).getTime() - new Date(rec.checkIn).getTime()) / 3600000)
    else setHrs(0)
  }, [rec])
  const doAction = async (selfie?: string, livenessToken?: string) => { setActing(true); try { const res = await apiFetch<{ record: AttRec; faceVerified?: boolean; autoRegistered?: boolean }>(!rec ? '/api/attendance/check-in' : '/api/attendance/check-out', { method: 'POST', body: JSON.stringify({ selfie, livenessToken }) }); const msg = !rec ? 'Checked in successfully' : 'Checked out successfully'; const desc = res.autoRegistered ? 'Your face was auto-registered for future verifications.' : res.faceVerified ? 'Face verified.' : ''; toast.success(msg, { description: desc || undefined }); load() } catch (e: any) { toast.error(e?.message || 'Attendance action failed', { description: 'Please try again.' }) } finally { setActing(false) } }
  const openCam = (a: 'in' | 'out') => { setCamAct(a); setCamOpen(true) }
  const sText = !rec ? 'Not Checked In' : !rec.checkOut ? `Checked In Since ${fmtT(rec.checkIn)}` : `Checked Out at ${fmtT(rec.checkOut)}`
  const sColor = !rec ? 'text-muted-foreground' : !rec.checkOut ? 'text-emerald-600 dark:text-emerald-400' : 'text-sky-600 dark:text-sky-400'
  const bLabel = !rec ? 'Check In' : !rec.checkOut ? 'Check Out' : 'Done for Today'
  const bDis = !!rec?.checkOut || acting
  return (
    <div className="space-y-6"><div><h1 className="text-2xl font-bold tracking-tight">Check In / Out</h1><p className="text-sm text-muted-foreground mt-1">Mark your attendance for today</p></div>
      <div className="flex flex-col items-center gap-6 py-4">
        {loading ? <Skeleton className="h-64 w-64 rounded-full" /> : <>
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 200 }} className="relative">
            {!rec?.checkOut && rec?.checkIn && <motion.div className="absolute inset-0 rounded-full bg-emerald-500/20" animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.2, 0.5] }} transition={{ repeat: Infinity, duration: 2 }} style={{ margin: '-12px' }} />}
            <button onClick={() => bDis ? undefined : openCam(!rec ? 'in' : 'out')} disabled={bDis} className={`relative z-10 w-52 h-52 sm:w-64 sm:h-64 rounded-full flex flex-col items-center justify-center gap-3 font-semibold text-lg transition-all ${bDis ? 'bg-muted text-muted-foreground cursor-not-allowed' : !rec ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-xl glow-primary' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl'}`}>
              {acting ? <Loader2 className="h-10 w-10 animate-spin" /> : bDis ? <CheckCircle2 className="h-10 w-10" /> : <Camera className="h-10 w-10" />}<span>{acting ? 'Processing...' : bLabel}</span>
              {!bDis && <span className="text-xs opacity-80 font-normal">Tap for selfie verification</span>}
            </button>
          </motion.div>
          <div className="text-center"><p className={`text-sm font-medium ${sColor}`}>{sText}</p>{rec?.checkIn && !rec?.checkOut && <p className="text-3xl font-bold mt-2 tabular-nums">{Math.floor(hrs)}h {String(Math.floor((hrs % 1) * 60)).padStart(2, '0')}m</p>}{rec?.checkIn && rec?.checkOut && <p className="text-3xl font-bold mt-2 tabular-nums">{fmtH(hrs)}</p>}{!rec && <p className="text-xs text-muted-foreground mt-2">Tap the button to check in</p>}</div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>{user?.department && <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{user.department}</span>}</div>
        </>}
      </div>
      <SelfieCapture open={camOpen} title={camAct === 'in' ? 'Check In Selfie' : 'Check Out Selfie'} description={camAct === 'in' ? 'Take a selfie to verify your identity for check-in.' : 'Take a selfie for check-out verification.'} onClose={() => setCamOpen(false)} onCapture={async (d, token) => { setCamOpen(false); await doAction(d, token) }} />
    </div>
  )
}
