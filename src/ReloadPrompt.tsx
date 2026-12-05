import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useI18n } from './i18n'

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

export function ReloadPrompt() {
  // Stays true after the prompt is dismissed: the waiting worker still needs applying.
  const [updateWaiting, setUpdateWaiting] = useState(false)
  // Wait for the user's first interaction before surfacing an update toast so it
  // neither interrupts initial map loading nor overrides Largest Contentful Paint.
  const [hasInteracted, setHasInteracted] = useState(false)
  const { t } = useI18n()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onNeedRefresh() {
      setUpdateWaiting(true)
    },
    onRegisteredSW(swUrl, registration) {
      if (!registration) return

      // Drop runtime caches from the previous caching strategy (it kept the ~50 MB
      // Taichung file); Workbox only cleans up its precache automatically.
      void caches.delete('data-cache')
      void caches.delete('unpkg-cache')

      const checkForUpdate = async () => {
        if (registration.installing || !navigator.onLine) return
        try {
          // Probe the worker script first: registration.update() rejects noisily
          // when the network is flaky or behind a captive portal.
          const res = await fetch(swUrl, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } })
          if (res.status === 200) await registration.update()
        } catch {
          // Transient network failure; the next trigger will retry.
        }
      }

      setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS)
      window.addEventListener('online', checkForUpdate)
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) checkForUpdate()
      })
    },
    onRegisterError(error) {
      console.error('Service worker registration failed:', error)
    },
  })

  useEffect(() => {
    if (!needRefresh || hasInteracted) return
    const markInteracted = () => setHasInteracted(true)
    window.addEventListener('pointerdown', markInteracted, { once: true, passive: true })
    window.addEventListener('keydown', markInteracted, { once: true, passive: true })
    return () => {
      window.removeEventListener('pointerdown', markInteracted)
      window.removeEventListener('keydown', markInteracted)
    }
  }, [needRefresh, hasInteracted])

  // A dismissed prompt must not pin users to an old version forever: apply the
  // waiting update the next time the app is backgrounded, when a reload is invisible.
  useEffect(() => {
    if (!updateWaiting) return
    const applyWhenHidden = () => {
      if (document.hidden) updateServiceWorker(true)
    }
    document.addEventListener('visibilitychange', applyWhenHidden)
    return () => document.removeEventListener('visibilitychange', applyWhenHidden)
  }, [updateWaiting, updateServiceWorker])

  const close = () => {
    setNeedRefresh(false)
  }

  const handleUpdate = () => {
    updateServiceWorker(true)
  }

  if (!needRefresh || !hasInteracted) {
    return null
  }

  return (
    <div
      className="fixed bottom-4 left-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-xl border border-neutral-200 bg-white/95 p-4 shadow-xl backdrop-blur-md dark:border-neutral-800 dark:bg-neutral-900/95"
      style={{ marginBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      <div className="mb-3 text-sm font-medium text-neutral-900 dark:text-neutral-100">
        <span>{t.reload.updateAvailable}</span>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleUpdate}
          className="h-9 flex-1 rounded-lg border border-neutral-900 bg-neutral-900 px-4 text-xs font-medium text-white transition-colors hover:bg-neutral-800 dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          {t.reload.updateNow}
        </button>
        <button
          type="button"
          onClick={close}
          className="h-9 flex-1 rounded-lg border border-neutral-200 bg-white px-4 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
        >
          {t.reload.close}
        </button>
      </div>
    </div>
  )
}
