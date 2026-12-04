'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { isIosNonSafari, needsIosInstall } from '@/lib/platform'

type State = { kind: 'checking' } | { kind: 'ok' } | { kind: 'install'; nonSafari: boolean }

/**
 * On iOS outside the installed app, shows only the install instructions.
 * Elsewhere renders children. Renders nothing until the platform is known,
 * so server and first client render match.
 */
export function InstallGate({ children }: { children?: ReactNode }) {
  const [state, setState] = useState<State>({ kind: 'checking' })

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean }
    const install = needsIosInstall({
      userAgent: nav.userAgent,
      maxTouchPoints: nav.maxTouchPoints,
      standalone: nav.standalone,
      displayModeStandalone: window.matchMedia('(display-mode: standalone)').matches,
    })
    setState(install ? { kind: 'install', nonSafari: isIosNonSafari(nav.userAgent) } : { kind: 'ok' })
  }, [])

  if (state.kind === 'checking') return null
  if (state.kind === 'ok') return <>{children}</>

  return (
    <main style={{ maxWidth: 420, margin: '0 auto', padding: '2rem 1.25rem', lineHeight: 1.5 }}>
      <h1 style={{ fontSize: '1.5rem' }}>Install Português</h1>
      {state.nonSafari && (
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
