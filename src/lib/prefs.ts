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
