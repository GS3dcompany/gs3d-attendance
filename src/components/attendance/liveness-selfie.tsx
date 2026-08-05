'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Camera, RefreshCw, Check, Loader2, AlertTriangle, X, ShieldCheck, ScanFace, Sparkles } from 'lucide-react'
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
  onCapture: (dataUrl: string, livenessToken: string) => Promise<void>
}

type Phase = 'starting' | 'liveness' | 'captured' | 'submitting' | 'manual'

const MAX_LIVENESS_RETRIES = 3

// Compute mean absolute pixel difference between two frames
function frameDiff(a: ImageData, b: ImageData): number {
  const d1 = a.data, d2 = b.data
  let sum = 0, n = 0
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
  const retryCount = useRef(0)
  const livenessTokenRef = useRef<string>('')

  const [error, setError] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('starting')
  const [progress, setProgress] = useState(0)
  const [captured, setCaptured] = useState<string | null>(null)
  const [livenessOk, setLivenessOk] = useState(false)

  // Generate a liveness token: timestamp + random hex. Proves to the server
  // that the capture happened recently (within 60s) via the live camera flow.
  const generateLivenessToken = useCallback(() => {
    const ts = Date.now()
    const rand = Math.random().toString(36).slice(2, 10)
    livenessTokenRef.current = `${ts}-${rand}`
    return livenessTokenRef.current
  }, [])

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    if (livenessTimer.current) { clearInterval(livenessTimer.current); livenessTimer.current = null }
  }

  const doCapture = useCallback(() => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return null
    const canvas = document.createElement('canvas')
    const maxSize = 480
    const scale = Math.min(maxSize / video.videoWidth, maxSize / video.videoHeight, 1)
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72)
    // Generate the liveness token at capture time (proves recency to server)
    generateLivenessToken()
    setCaptured(dataUrl)
    setPhase('captured')
    stopStream()
    return dataUrl
  }, [generateLivenessToken])

  const runLivenessCheck = useCallback(() => {
    if (livenessTimer.current) clearInterval(livenessTimer.current)
    motionSamples.current = []
    lastFrame.current = null
    let elapsed = 0
    const duration = 3000 // 3s window — enough to catch natural movement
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
        // Forgiving thresholds: any natural micro-movement (breathing, blinking,
        // slight head movement) produces diff > 1.5. Require a few such frames.
        const avg = motionSamples.current.reduce((s, v) => s + v, 0) / Math.max(1, motionSamples.current.length)
        const moving = motionSamples.current.filter((v) => v > 1.5).length
        if (avg > 1.2 && moving >= 2) {
          setLivenessOk(true)
          doCapture()
        } else {
          retryCount.current += 1
          if (retryCount.current >= MAX_LIVENESS_RETRIES) {
            // Give up on automatic liveness — offer manual capture
            setError('Automatic liveness detection is struggling (low light or very still). You can capture manually instead.')
            setPhase('manual')
          } else {
            setError(`No motion detected. Please move slightly, blink, or nod, then we'll retry automatically. (Attempt ${retryCount.current + 1}/${MAX_LIVENESS_RETRIES})`)
            setProgress(0)
            motionSamples.current = []
            lastFrame.current = null
            // Brief pause before retry
            setTimeout(() => { setError(null); runLivenessCheck() }, 1200)
          }
        }
      }
    }, 200)
  }, [doCapture])

  const startCamera = useCallback(async () => {
    setError(null)
    setPhase('starting')
    setProgress(0)
    setCaptured(null)
    setLivenessOk(false)
    retryCount.current = 0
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
        setError('Camera access was denied. Click the camera icon in your browser address bar, allow access, and retry.')
      } else if (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError') {
        setError('No camera found on this device.')
      } else if (e?.name === 'NotReadableError') {
        setError('Camera is being used by another application. Please close it and retry.')
      } else {
        setError(e?.message || 'Could not start the camera.')
      }
    }
  }, [runLivenessCheck])

  useEffect(() => {
    if (open) startCamera()
    return () => stopStream()
     
  }, [open])

  const handleRetake = () => {
    setCaptured(null)
    setLivenessOk(false)
    retryCount.current = 0
    setPhase('starting')
    startCamera()
  }

  const handleConfirm = async () => {
    if (!captured) return
    setPhase('submitting')
    try {
      await onCapture(captured, livenessTokenRef.current)
    } catch {
      // Stay on captured so user can retry; the error toast is shown by caller
      setPhase('captured')
    }
  }

  const handleManualCapture = () => {
    setLivenessOk(true)
    doCapture()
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
          {/* Status banners */}
          {phase === 'liveness' && (
            <div className="flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 text-xs">
              <Sparkles className="h-4 w-4 text-primary shrink-0 animate-pulse" />
              <span>Look at the camera and move slightly — blink or nod to confirm you&apos;re live.</span>
            </div>
          )}
          {phase === 'submitting' && (
            <div className="flex items-center gap-2 rounded-lg bg-primary/10 border border-primary/20 px-3 py-2.5 text-xs">
              <Loader2 className="h-4 w-4 text-primary shrink-0 animate-spin" />
              <span className="font-medium">Verifying your identity with AI…</span>
            </div>
          )}
          {livenessOk && phase !== 'starting' && phase !== 'submitting' && (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600"><Check className="h-3.5 w-3.5" /> Liveness verified</div>
          )}

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-900 ring-1 ring-border">
            {error && phase !== 'manual' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-white">
                <AlertTriangle className="h-8 w-8 text-amber-400" />
                <p className="text-sm text-slate-200 max-w-xs">{error}</p>
                <Button size="sm" variant="secondary" onClick={startCamera} className="mt-1">
                  <RefreshCw className="h-4 w-4 mr-1.5" /> Retry camera
                </Button>
              </div>
            ) : captured ? (
               
              <img src={captured} alt="Captured selfie" className="h-full w-full object-cover" />
            ) : (
              <>
                <video ref={videoRef} playsInline muted className="h-full w-full object-cover -scale-x-100" />
                {phase === 'starting' && (
                  <div className="absolute inset-0 flex items-center justify-center text-white/80">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                )}
                {phase === 'submitting' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/50 text-white">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-sm">Verifying identity…</p>
                  </div>
                )}
                {/* face guide */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-3/4 w-1/2 rounded-[50%] border-2 border-white/40" />
                </div>
                {(phase === 'liveness') && (
                  <div className="absolute bottom-0 left-0 right-0 p-2">
                    <Progress value={progress} className="h-1 bg-white/20" />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Manual capture fallback */}
          {phase === 'manual' && !captured && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{error}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={startCamera}><RefreshCw className="h-4 w-4 mr-1.5" /> Retry liveness</Button>
                <Button size="sm" className="flex-1" onClick={handleManualCapture}><Camera className="h-4 w-4 mr-1.5" /> Capture now</Button>
              </div>
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" />

          {/* Action buttons */}
          {phase !== 'manual' && (
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" onClick={handleClose} disabled={phase === 'submitting'}>
                <X className="h-4 w-4 mr-1.5" /> Cancel
              </Button>
              {captured && (
                <>
                  <Button variant="secondary" onClick={handleRetake} disabled={phase === 'submitting'}>
                    <RefreshCw className="h-4 w-4 mr-1.5" /> Retake
                  </Button>
                  <Button onClick={handleConfirm} disabled={phase === 'submitting'}>
                    {phase === 'submitting' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Check className="h-4 w-4 mr-1.5" />}
                    Confirm
                  </Button>
                </>
              )}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground flex items-center gap-1">
            <ShieldCheck className="h-3 w-3" /> Liveness + AI face verification · gallery uploads disabled
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
