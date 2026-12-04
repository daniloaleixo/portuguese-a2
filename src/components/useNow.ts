'use client'

import { useEffect, useState } from 'react'

/** The current time, refreshed every `intervalMs` and whenever the app comes back to the foreground. */
export function useNow(intervalMs: number): [Date, (d: Date) => void] {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    const id = window.setInterval(tick, intervalMs)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])
  return [now, setNow]
}
