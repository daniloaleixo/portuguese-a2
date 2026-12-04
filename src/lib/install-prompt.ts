'use client'

import { useCallback, useSyncExternalStore } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// The event can fire before any component mounts, so capture it at module level.
let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()

function set(e: BeforeInstallPromptEvent | null) {
  deferred = e
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    set(e as BeforeInstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => set(null))
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}

const getSnapshot = () => deferred !== null
const getServerSnapshot = () => false

export function useInstallPrompt(): { canInstall: boolean; install(): Promise<void> } {
  const canInstall = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  const install = useCallback(async () => {
    const e = deferred
    if (!e) return
    set(null)
    try {
      await e.prompt()
    } catch {
      // prompt() can reject if it was already used or not user-initiated; nothing to recover.
    }
  }, [])

  return { canInstall, install }
}
