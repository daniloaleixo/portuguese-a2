'use client'

import { useSyncExternalStore, type ReactNode } from 'react'
import { isIosNonSafari, needsIosInstall } from '@/lib/platform'

type Snapshot = 'checking' | 'ok' | 'ios-safari' | 'ios-other'

const MQ = '(display-mode: standalone)'

function subscribe(onChange: () => void): () => void {
  const mq = window.matchMedia(MQ)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

function getSnapshot(): Snapshot {
  const nav = navigator as Navigator & { standalone?: boolean }
  const install = needsIosInstall({
    userAgent: nav.userAgent,
    maxTouchPoints: nav.maxTouchPoints,
    standalone: nav.standalone,
    displayModeStandalone: window.matchMedia(MQ).matches,
  })
  if (!install) return 'ok'
  return isIosNonSafari(nav.userAgent) ? 'ios-other' : 'ios-safari'
}

const getServerSnapshot = (): Snapshot => 'checking'

/**
 * On iOS outside the installed app, shows only the install instructions.
 * Elsewhere renders children. Renders nothing until the platform is known,
 * so server and first client render match.
 */
export function InstallGate({ children }: { children?: ReactNode }) {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)

  if (state === 'checking') return null
  if (state === 'ok') return <>{children}</>

  return (
    <main style={{ maxWidth: 420, margin: '0 auto', padding: '2rem 1.25rem', lineHeight: 1.5 }}>
      <h1 style={{ fontSize: '1.5rem' }}>Install Português</h1>
      {state === 'ios-other' && (
        <p style={{ fontWeight: 600 }}>Open this page in Safari first. Other browsers cannot add it to your home screen.</p>
      )}
      <ol style={{ paddingLeft: '1.25rem', display: 'grid', gap: '1rem' }}>
        <li>
          Tap <strong>Share</strong> <span aria-hidden>⬆︎</span> in Safari&apos;s toolbar.
        </li>
        <li>
          Choose <strong>&ldquo;Add to Home Screen&rdquo;</strong> <span aria-hidden>➕</span>.
        </li>
        <li>
          Open <strong>&ldquo;Português&rdquo;</strong> from your home screen <span aria-hidden>📱</span>.
        </li>
      </ol>
      <p>Your progress is saved inside the app on your home screen.</p>
    </main>
  )
}
