'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, RefreshCw, Check, Loader2, AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'

interface Props {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  onCapture: (dataUrl: string, livenessToken: string) => void
}

export function SelfieCapture({ open, title, description, onClose, onCapture }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [captured, setCaptured] = useState<string | null>(null)
  const [capturedAt, setCapturedAt] = useState<number>(0)
  const [ready, setReady] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  const startCamera = async () => {
    setError(null)
    setReady(false)
    setCaptured(null)
    setCapturedAt(0)
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera API is not supported in this browser.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setReady(true)
    } catch (e: any) {
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') {
        setError('Camera access was denied. Please allow camera permission in your browser settings and try again.')
      } else if (e?.name === 'NotFoundError' || e?.name === 'OverconstrainedError') {
        setError('No camera was found on this device.')
      } else {
        setError(e?.message || 'Could not start the camera.')
      }
    }
  }

  useEffect(() => {
    if (open) startCamera()
    return () => stopStream()
     
  }, [open])

  const handleCapture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    const maxSize = 480
    const scale = Math.min(maxSize / video.videoWidth, maxSize / video.videoHeight, 1)
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // Draw un-mirrored so the stored selfie is correct orientation
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7)
    setCaptured(dataUrl)
    setCapturedAt(Date.now())
    stopStream()
  }

  const handleRetake = () => {
    setCaptured(null)
    startCamera()
  }

  const handleConfirm = async () => {
    if (!captured) return
    setSubmitting(true)
    try {
      // Generate liveness token: timestamp-randomHex
      const token = `${capturedAt}-${crypto.randomUUID?.() || Math.random().toString(36).slice(2)}`
      await onCapture(captured, token)
    } finally {
      setSubmitting(false)
    }
  }

  const handleClose = () => {
    if (submitting) return
    stopStream()
    setCaptured(null)
    setCapturedAt(0)
    setError(null)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary" />
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <div className="space-y-3">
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
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover -scale-x-100"
                />
                {!ready && (
                  <div className="absolute inset-0 flex items-center justify-center text-white/80">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                )}
                {/* face guide */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="h-3/4 w-1/2 rounded-[50%] border-2 border-white/40" />
                </div>
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={handleClose} disabled={submitting}>
              <X className="h-4 w-4 mr-1.5" /> Cancel
            </Button>
            {captured ? (
              <>
                <Button variant="secondary" onClick={handleRetake} disabled={submitting}>
                  <RefreshCw className="h-4 w-4 mr-1.5" /> Retake
                </Button>
                <Button onClick={handleConfirm} disabled={submitting}>
                  {submitting ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Check className="h-4 w-4 mr-1.5" />}
                  Confirm
                </Button>
              </>
            ) : (
              <Button onClick={handleCapture} disabled={!ready || !!error}>
                <Camera className="h-4 w-4 mr-1.5" /> Capture
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
