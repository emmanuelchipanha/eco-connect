import { useEffect, useState } from 'react'

declare const __ECO_CONNECT_VERSION__: string

export default function UpdateNotifier() {
  const [updateAvailable, setUpdateAvailable] = useState(false)

  useEffect(() => {
    let checking = false
    let disposed = false

    const checkForUpdate = async () => {
      if (checking || disposed) return
      checking = true
      try {
        const response = await fetch(`/version.json?check=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        })
        if (!response.ok) return
        const data: { version?: string } = await response.json()
        if (!data.version || disposed) return

        // Compare the server version with the version embedded in this running app.
        // This detects stale cached/installed builds immediately on startup.
        if (data.version !== __ECO_CONNECT_VERSION__) {
          setUpdateAvailable(true)
        }
      } catch {
        // Keep the app usable when the network is temporarily unavailable.
      } finally {
        checking = false
      }
    }

    void checkForUpdate()
    const interval = window.setInterval(() => void checkForUpdate(), 45_000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void checkForUpdate()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      disposed = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  if (!updateAvailable) return null

  return (
    <div
      role="alert"
      style={{
        position: 'fixed',
        zIndex: 99999,
        left: 16,
        right: 16,
        bottom: 16,
        maxWidth: 520,
        margin: '0 auto',
        padding: '14px 16px',
        borderRadius: 14,
        background: '#123b2b',
        color: '#fff',
        boxShadow: '0 8px 30px rgba(0,0,0,.24)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
        fontFamily: 'Arial, sans-serif',
      }}
    >
      <span style={{ fontSize: 14, lineHeight: 1.45 }}>
        Toleo jipya la ECO CONNECT linapatikana.
      </span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          flexShrink: 0,
          border: 0,
          borderRadius: 9,
          padding: '10px 14px',
          background: '#fff',
          color: '#123b2b',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        Sasisha sasa
      </button>
    </div>
  )
}
