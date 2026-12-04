'use client'

import { useEffect, useState } from 'react'
import deckData from '@/generated/deck.json'
import { createPlayer } from '@/lib/audio-player'
import type { Deck } from '@/lib/deck/types'
// Imported for its side effect too: the beforeinstallprompt listener attaches at app load.
import '@/lib/install-prompt'
import { registerSw } from '@/lib/register-sw'
import { Home } from './Home'
import { InstallGate } from './InstallGate'
import { Settings } from './Settings'
import { Study } from './Study'
import { useProgress } from './useProgress'

const deck = deckData as Deck

// One shared audio element for the whole app; created lazily on first use.
const player = createPlayer()

type Screen = 'home' | 'study' | 'settings'

function Main() {
  const { ready, progress, rescued, error, update } = useProgress()
  const [screen, setScreen] = useState<Screen>('home')

  // Same markup on the server and the first client render.
  if (!ready) return <div className="app" />

  return (
    <div className="app">
      {error && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}
      {progress &&
        (screen === 'study' ? (
          <Study deck={deck} progress={progress} update={update} player={player} onExit={() => setScreen('home')} />
        ) : screen === 'settings' ? (
          <Settings progress={progress} update={update} rescued={rescued} onBack={() => setScreen('home')} />
        ) : (
          <Home
            deck={deck}
            progress={progress}
            update={update}
            rescued={rescued.length > 0}
            onStudy={() => {
              player.unlock() // synchronously inside the tap, before any state change
              setScreen('study')
            }}
            onSettings={() => setScreen('settings')}
          />
        ))}
    </div>
  )
}

export function App() {
  useEffect(() => {
    registerSw()
  }, [])

  return (
    <InstallGate>
      <Main />
    </InstallGate>
  )
}
