export type Player = {
  /** Call synchronously inside a tap handler: lets later, non-tap playback start on iOS. Never throws. */
  unlock(): void
  /** Plays /audio/<file> on the shared element. Rejects if the clip can't be fetched or played. */
  play(file: string): Promise<void>
}

export function createPlayer(): Player {
  let el: HTMLAudioElement | null = null
  let url: string | null = null
  let latest = 0

  // Created lazily so the module can load during server rendering.
  const audio = () => (el ??= new Audio())

  return {
    unlock() {
      try {
        void audio()
          .play()
          ?.catch(() => {})
      } catch {
        // Some browsers throw synchronously without a source; unlocking is best effort.
      }
    },

    async play(file) {
      const mine = ++latest
      const res = await fetch(`/audio/${file}`)
      if (!res.ok) throw new Error(`Audio ${file}: HTTP ${res.status}`)
      const blob = await res.blob()
      if (mine !== latest) return // a newer clip was requested meanwhile
      const a = audio()
      const next = URL.createObjectURL(blob)
      a.pause()
      a.src = next
      if (url) URL.revokeObjectURL(url)
      url = next
      await a.play()
    },
  }
}
