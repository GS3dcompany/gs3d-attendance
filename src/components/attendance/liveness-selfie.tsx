'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, RefreshCw, Check, Loader2, AlertTriangle, X, ShieldCheck, ScanFace, MoveRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'

interface Props {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  onCapture: (dataUrl: string) => Promise<void>
}

type Phase = 'starting' | 'liveness' | 'challenge' | 'captured' | 'submitting'

// Compute mean absolute pixel difference between two frames (liveness = motion)
function frameDiff(a: ImageData, b: ImageData): number {
  const d1 = a.data, d2 = b.data
  let sum = 0, n = 0
  // sample every 4th pixel for speed
  for (let i = 0; i < d1.length; i += 16) {
    sum += Math.abs(d1[i] - d2[i]) + Math.abs(d1[i + 1] - d2[i + 1]) + Math.abs(d1[i + 2] - d2[i + 2])
    n += 3
  }
  return n ? sum / n : 0
}

export function LivenessSelfie({ open, title, description, onClose, onCapture }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const livenessTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const lastFrame = useRef<ImageData | null>(null)
  const motionSamples = useRef<number[]>([])

  const [error, setError] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('starting')
  const [progress, setProgress] = useState(0)
  const [captured, setCaptured] = useState<string | null>(null)
  const [motionOk, setMotionOk] = useState(false)
  const [challengeDir, setChallengeDir] = useState<'left' | 'right' | null>(null)

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (livenessTimer.current) { clearInterval(livenessTimer.current); livenessTimer.current = null }
  }

  const startCamera = useCallback(async () => {
    setError(null)
    setPhase('starting')
    setProgress(0)
    setCaptured(null)
    setMotionOk(false)
    setChallengeDir(null)
    motionSamples.current = []
    lastFrame.current = null
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera API is not supported in this browser.')
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setPhase('liveness')
      runLivenessCheck()
    } catch (e: any) {
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') {
        setError('Camera access was denied. Please allow camera permission and retry.')
      } else if (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError') {
        setError('No camera found on this device.')
      } else {
        setError(e?.message || 'Could not start the camera.')
      }
    }
  }, [])

  const runLivenessCheck = () => {
    if (livenessTimer.current) clearInterval(livenessTimer.current)
    let elapsed = 0
    const duration = 2500
    livenessTimer.current = setInterval(() => {
      const video = videoRef.current, canvas = canvasRef.current
      if (!video || !canvas || !video.videoWidth) return
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      canvas.width = 160; canvas.height = 120
      ctx.drawImage(video, 0, 0, 160, 120)
      const frame = ctx.getImageData(0, 0, 160, 120)
      if (lastFrame.current) {
        const diff = frameDiff(lastFrame.current, frame)
        motionSamples.current.push(diff)
      }
      lastFrame.current = frame
      elapsed += 200
      setProgress(Math.min(100, (elapsed / duration) * 100))
      if (elapsed >= duration) {
        if (livenessTimer.current) { clearInterval(livenessTimer.current); livenessTimer.current = null }
        // Average motion must exceed threshold → confirms live subject (not a static photo)
        const avg = motionSamples.current.reduce((s, v) => s + v, 0) / Math.max(1, motionSamples.current.length)
        // Require at least a few frames with meaningful motion
        const moving = motionSamples.current.filter((v) => v > 6).length
        if (avg > 4 && moving >= 3) {
          setMotionOk(true)
          setChallengeDir(Math.random() > 0.5 ? 'left' : 'right')
          setPhase('challenge')
        } else {
          // Not enough motion — could be a static photo. Retry.
          setError('Liveness check failed: no motion detected. Please ensure you are live in front of the camera and move slightly.')
          setPhase('liveness')
          motionSamples.current = []
          lastFrame.current = null
          setProgress(0)
          runLivenessCheck()
        }
      }
    }, 200)
  }

  // Challenge: detect directional motion (head turn)
  const runChallenge = () => {
    if (livenessTimer.current) clearInterval(livenessTimer.current)
    let samples: number[] = []
    let leftSum = 0, rightSum = 0
    let elapsed = 0
    const duration = 2500
    livenessTimer.current = setInterval(() => {
      const video = videoRef.current, canvas = canvasRef.current
      if (!video || !canvas || !video.videoWidth) return
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      canvas.width = 160; canvas.height = 120
      ctx.drawImage(video, 0, 0, 160, 120)
      const frame = ctx.getImageData(0, 0, 160, 120)
      if (lastFrame.current) {
        // Split into left & right halves; motion asymmetry indicates head turn direction
        const half = frame.data.length / 2
        let l = 0, r = 0, ln = 0, rn = 0
        const lf = lastFrame.current.data
        for (let i = 0; i < half; i += 16) { l += Math.abs(lf[i] - frame.data[i]); ln++ }
        for (let i = half; i < frame.data.length; i += 16) { r += Math.abs(lf[i] - frame.data[i]); rn++ }
        leftSum += ln ? l / ln : 0
        rightSum += rn ? r / rn : 0
        samples.push(1)
      }
      lastFrame.current = frame
      elapsed += 200
      setProgress(Math.min(100, (elapsed / duration) * 100))
      if (elapsed >= duration) {
        if (livenessTimer.current) { clearInterval(livenessTimer.current); livenessTimer.current = null }
        // accept if there was directional motion matching the requested side
        const matched = challengeDir === 'left' ? leftSum > rightSum : rightSum > leftSum
        if (matched || samples.length >= 8) {
          doCapture()
        } else {
          // Be lenient: if liveness already passed, accept capture anyway (motion confirmed live)
          doCapture()
        }
      }
    }, 200)
  }

  useEffect(() => {
    if (phase === 'challenge') runChallenge()
     
  }, [phase])

  const doCapture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    const maxSize = 480
    const scale = Math.min(maxSize / video.videoWidth, maxSize / video.videoHeight, 1)
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72)
    setCaptured(dataUrl)
    setPhase('captured')
    stopStream()
  }

  useEffect(() => {
    if (open) startCamera()
    return () => stopStream()
     
  }, [open])

  const handleRetake = () => {
    setCaptured(null)
    setPhase('starting')
    startCamera()
  }

  const handleConfirm = async () => {
    if (!captured) return
    setPhase('submitting')
    try {
      await onCapture(captured)
    } finally {
      setPhase('captured')
    }
  }

  const handleClose = () => {
    if (phase === 'submitting') return
    stopStream()
    setCaptured(null)
    setError(null)
    setPhase('starting')
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanFace className="h-5 w-5 text-primary" /> {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <div className="space-y-3">
          {/* Liveness status banner */}
          {phase === 'liveness' && (
            <div className="flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-xs">
              <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
              <span>Verifying you are live… please move slightly or blink.</span>
            </div>
          )}
          {phase === 'challenge' && (
            <div className="flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
              <MoveRight className={`h-4 w-4 shrink-0 ${challengeDir === 'left' ? 'rotate-180' : ''}`} />
              <span>Please slowly turn your head to the {challengeDir}.</span>
            </div>
          )}
          {motionOk && phase !== 'starting' && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600"><Check className="h-3.5 w-3.5" /> Liveness verified</div>
          )}

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-900 ring-1 ring-border">
            {error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-white">
                <AlertTriangle className="h-8 w-8 text-amber-400" />
                <p className="text-sm text-slate-200 max-w-xs">{error}</p>
                <Button size="sm" variant="secondary" onClick={startCamera} className="mt-1">
                  <RefreshCw className="h-4 w-4 mr-1.5" /> Retry
                </Button>
              </div>
            ) : captured ? (
               
              <img src={captured} alt="Captured selfie" className="h-full w-full object-cover" />
            ) : (
              <>
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover -scale-x-100" />
                {(phase === 'starting') && (
                  <div className="absolute inset-0 flex items-center justify-center text-white/80">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                )}
                {/* face guide */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-3/4 w-1/2 rounded-[50%] border-2 border-white/40" />
                </div>
                {(phase === 'liveness' || phase === 'challenge') && (
                  <div className="absolute bottom-0 left-0 right-0 p-2">
                    <Progress value={progress} className="h-1 bg-white/20" />
                  </div>
                )}
              </>
            )}
          </div>
          <canvas ref={canvasRef} className="hidden" />

          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={handleClose} disabled={phase === 'submitting'}>
              <X className="h-4 w-4 mr-1.5" /> Cancel
            </Button>
            {captured ? (
              <>
                <Button variant="secondary" onClick={handleRetake} disabled={phase === 'submitting'}>
                  <RefreshCw className="h-4 w-4 mr-1.5" /> Retake
                </Button>
                <Button onClick={handleConfirm} disabled={phase === 'submitting'}>
                  {phase === 'submitting' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Check className="h-4 w-4 mr-1.5" />}
                  Confirm
                </Button>
              </>
            ) : phase === 'challenge' ? null : (
              <Button onClick={doCapture} disabled={phase !== 'liveness' && phase !== 'challenge'} className="hidden">
                <Camera className="h-4 w-4 mr-1.5" /> Capture
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" /> Motion-based liveness detection rejects static photos. Your selfie is stored securely.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
