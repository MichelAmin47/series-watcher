import { useCallback, useState } from 'react'
import type { Audience } from './database.types'

const AUDIENCE_KEY = 'seriewatcher.audience'

function readAudience(): Audience {
  try {
    return localStorage.getItem(AUDIENCE_KEY) === 'me' ? 'me' : 'together'
  } catch {
    return 'together'
  }
}

const SHOW_FINISHED_KEY = 'seriewatcher.showFinished'

function readShowFinished(): boolean {
  try {
    return localStorage.getItem(SHOW_FINISHED_KEY) !== 'false'
  } catch {
    return true
  }
}

/** Whether the Uitgekeken/Gestopt sections are expanded; open by default, remembered per device. */
export function useShowFinished(): [boolean, (show: boolean) => void] {
  const [showFinished, setShowFinished] = useState<boolean>(readShowFinished)
  const set = useCallback((next: boolean) => {
    setShowFinished(next)
    try {
      localStorage.setItem(SHOW_FINISHED_KEY, String(next))
    } catch {
      // Storage unavailable; the choice just is not remembered.
    }
  }, [])
  return [showFinished, set]
}

/** The Samen/Ik tab on the list page, remembered per device. */
export function useAudience(): [Audience, (audience: Audience) => void] {
  const [audience, setAudience] = useState<Audience>(readAudience)
  const set = useCallback((next: Audience) => {
    setAudience(next)
    try {
      localStorage.setItem(AUDIENCE_KEY, next)
    } catch {
      // Storage unavailable; the choice just is not remembered.
    }
  }, [])
  return [audience, set]
}
