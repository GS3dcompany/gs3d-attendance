'use client'

import { useEffect, useState } from 'react'

export interface GeoData { lat: number; lng: number; accuracy: number }
export type GeoStatus = 'idle' | 'prompting' | 'granted' | 'denied' | 'unavailable' | 'error'

export function useGeolocation(auto = false) {
  const [geo, setGeo] = useState<GeoData | null>(null)
  const [status, setStatus] = useState<GeoStatus>('idle')

  const request = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('unavailable')
      return
    }
    setStatus('prompting')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy })
        setStatus('granted')
      },
      (err) => {
        setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'error')
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    )
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (auto) request()
  }, [auto])

  return { geo, status, request }
}
