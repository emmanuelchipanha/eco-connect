import { useEffect, useRef, useState } from 'react'

export default function PwaUpdatePrompt() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null)
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [updating, setUpdating] = useState(false)
  const refreshing = useRef(false)

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return

    let active = true
    let currentRegistration: ServiceWorkerRegistration | null = null

    const checkForUpdate = async () => {
      if (!currentRegistration) return
      try {
        await currentRegistration.update()
      } catch {
        // Keep the current app available when the network is unavailable.
      }
    }

    const handleControllerChange = () => {
      if (!refreshing.current) return
      window.location.reload()
    }

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)

    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => {
        if (!active) return
        currentRegistration = reg
        setRegistration(reg)

        if (reg.waiting && navigator.serviceWorker.controller) {
          setUpdateAvailable(true)
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing
          if (!installing) return

          installing.addEventListener('statechange', () => {
            if (
              active &&
              installing.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              setUpdateAvailable(true)
            }
          })
        })

        void checkForUpdate()
      })
      .catch(() => {
        // Registration is optional; the web app remains usable without it.
      })

    const handleFocus = () => { void checkForUpdate() }
    window.addEventListener('focus', handleFocus)
    const interval = window.setInterval(() => { void checkForUpdate() }, 60 * 60 * 1000)

    return () => {
      active = false
      window.removeEventListener('focus', handleFocus)
      window.clearInterval(interval)
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
    }
  }, [])

  const applyUpdate = () => {
    const waitingWorker = registration?.waiting
    if (!waitingWorker) {
      void registration?.update()
      return
    }

    setUpdating(true)
    refreshing.current = true
    waitingWorker.postMessage({ type: 'SKIP_WAITING' })
  }

  if (!updateAvailable) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="eco-update-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'grid',
        placeItems: 'center',
        padding: 20,
        background: 'rgba(15, 23, 42, 0.58)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <section
        style={{
          width: 'min(100%, 420px)',
          borderRadius: 20,
          padding: 24,
          background: '#ffffff',
          color: '#172033',
          boxShadow: '0 24px 80px rgba(0,0,0,.25)',
          fontFamily: 'inherit',
          textAlign: 'center',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            width: 54,
            height: 54,
            margin: '0 auto 14px',
            display: 'grid',
            placeItems: 'center',
            borderRadius: 16,
            background: '#e8f5ee',
            color: '#16834a',
            fontSize: 27,
            fontWeight: 800,
          }}
        >
          ↻
        </div>
        <h2 id="eco-update-title" style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 750 }}>
          Toleo jipya la ECO CONNECT
        </h2>
        <p style={{ margin: '0 0 22px', color: '#586174', lineHeight: 1.55, fontSize: 14 }}>
          Kuna maboresho mapya. Sasisha app ili uanze kutumia toleo jipya.
        </p>
        <button
          type="button"
          onClick={applyUpdate}
          disabled={updating}
          style={{
            width: '100%',
            minHeight: 46,
            border: 0,
            borderRadius: 12,
            background: '#16834a',
            color: '#ffffff',
            fontSize: 15,
            fontWeight: 700,
            cursor: updating ? 'wait' : 'pointer',
            opacity: updating ? 0.75 : 1,
          }}
        >
          {updating ? 'Inasasisha...' : 'Update sasa'}
        </button>
        <button
          type="button"
          onClick={() => setUpdateAvailable(false)}
          disabled={updating}
          style={{
            marginTop: 10,
            padding: '9px 16px',
            border: 0,
            background: 'transparent',
            color: '#667085',
            fontSize: 14,
            cursor: updating ? 'wait' : 'pointer',
          }}
        >
          Baadaye
        </button>
      </section>
    </div>
  )
}
