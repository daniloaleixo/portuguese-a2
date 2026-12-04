'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { migrate, ProgressError, STORAGE_KEY, type Progress } from '@/lib/storage/schema'
import { listRescued, loadProgress, rescueRaw, saveProgress, type Rescued } from '@/lib/storage/store'

export type ProgressState = {
  ready: boolean
  progress: Progress | null
  rescuedKey: string | null
  /** Every rescue copy on this device, from this session or earlier ones. */
  rescued: Rescued[]
  /** A message for the learner when loading or saving failed. */
  error: string | null
}

const INITIAL: ProgressState = { ready: false, progress: null, rescuedKey: null, rescued: [], error: null }
const LOAD_FAILED = "We couldn't open your saved progress. Nothing was changed."
const SAVE_FAILED = "Couldn't save your progress on this device."

function safeListRescued(): Rescued[] {
  try {
    return listRescued(window.localStorage)
  } catch {
    return []
  }
}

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
        set({ ready: true, progress, rescuedKey, rescued: safeListRescued(), error: null })
      } catch (e) {
        // progress stays null, so update() can never overwrite the stored data this session.
        const error = e instanceof ProgressError ? e.message : LOAD_FAILED
        set({ ready: true, progress: null, rescuedKey: null, rescued: safeListRescued(), error })
        return
      }
      try {
        void navigator.storage?.persist?.()?.catch(() => {})
      } catch {
        // Persistence is a best-effort request.
      }
    },

    /**
     * Applies `fn` to the freshest valid stored progress, so a change made in another tab isn't lost.
     * If the stored value is unreadable, `fn` applies to the in-memory progress, and the stored value is
     * overwritten only once a rescue copy of it exists. If it can't be read or copied, nothing is saved.
     */
    update(fn: (p: Progress) => Progress) {
      if (!state.progress) return
      const ls = window.localStorage
      let base = state.progress
      let rescued = state.rescued
      let canSave = true
      try {
        const raw = ls.getItem(STORAGE_KEY)
        if (raw !== null) {
          try {
            base = migrate(JSON.parse(raw))
          } catch {
            rescueRaw(ls, raw, new Date())
            rescued = safeListRescued()
          }
        }
      } catch {
        canSave = false
      }
      const progress = fn(base)
      let error: string | null = canSave ? null : SAVE_FAILED
      if (canSave) {
        try {
          saveProgress(ls, progress)
        } catch {
          error = SAVE_FAILED
        }
      }
      set({ ...state, progress, rescued, error })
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
