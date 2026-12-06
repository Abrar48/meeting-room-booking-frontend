import { lazy } from 'react'
import type { ComponentType } from 'react'

export function lazyWithRetry<T extends ComponentType<Record<string, never>>>(
  factory: () => Promise<{ default: T }>,
  chunkKey: string,
) {
  return lazy(async () => {
    const storageKey = `lazy_retry_${chunkKey}`
    try {
      const mod = await factory()
      try {
        window.sessionStorage.removeItem(storageKey)
      } catch {
        // Ignore storage errors in restricted environments
      }
      return mod
    } catch (error) {
      let alreadyRetried: boolean
      try {
        alreadyRetried = window.sessionStorage.getItem(storageKey) === '1'
        if (!alreadyRetried) {
          window.sessionStorage.setItem(storageKey, '1')
        }
      } catch {
        alreadyRetried = true
      }

      if (!alreadyRetried && typeof window !== 'undefined') {
        window.location.reload()
        return new Promise<{ default: T }>(() => {})
      }

      throw error
    }
  })
}
