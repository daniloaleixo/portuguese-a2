'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { ProgressError, type Progress } from '@/lib/storage/schema'
import { loadProgress, saveProgress } from '@/lib/storage/store'

export type ProgressState = {
  ready: boolean
  progress: Progress | null
  rescuedKey: string | null
  /** A message for the learner when loading or saving failed. */
  error: string | null
}

const INITIAL: ProgressState = { ready: false, progress: null, rescuedKey: null, error: null }
const LOAD_FAILED = "We couldn't open your saved progress. Nothing was changed."
const SAVE_FAILED = "Couldn't save your progress on this device."

/**
 * Holds progress outside React so loading can happen in an effect without setState there.
 * Nothing here touches localStorage until load() runs.
 */
function createProgressStore() {
  let state = INITIAL
  let loadStarted = false
  const listeners = new Set<() => void>()
  const set = (next: ProgressState) => {
    state = next
    listeners.forEach((l) => l())
  }

  return {
    subscribe(l: () => void) {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    getSnapshot: () => state,

    load() {
      if (loadStarted) return
      loadStarted = true
      try {
        const { progress, rescuedKey } = loadProgress(window.localStorage, new Date())
        set({ ready: true, progress, rescuedKey, error: null })
      } catch (e) {
        // progress stays null, so update() can never overwrite the stored data this session.
        set({ ready: true, progress: null, rescuedKey: null, error: e instanceof ProgressError ? e.message : LOAD_FAILED })
        return
      }
      try {
        void navigator.storage?.persist?.()?.catch(() => {})
      } catch {
        // Persistence is a best-effort request.
      }
    },

    update(fn: (p: Progress) => Progress) {
      if (!state.progress) return
      const progress = fn(state.progress)
      let error: string | null = null
      try {
        saveProgress(window.localStorage, progress)
      } catch {
        error = SAVE_FAILED
      }
      set({ ...state, progress, error })
    },
  }
}

const serverSnapshot = () => INITIAL

export function useProgress(): ProgressState & { update(fn: (p: Progress) => Progress): void } {
  const [store] = useState(createProgressStore)
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, serverSnapshot)
  useEffect(() => store.load(), [store])
  return { ...state, update: store.update }
}
