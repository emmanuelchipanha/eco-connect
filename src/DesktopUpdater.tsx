import { useEffect, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { relaunch } from '@tauri-apps/plugin-process';
import { check } from '@tauri-apps/plugin-updater';

export default function DesktopUpdater() {
  const [available, setAvailable] = useState<Awaited<ReturnType<typeof check>>>(null);
  const [installing, setInstalling] = useState(false);
  const [message, setMessage] = useState('');
  const [language, setLanguage] = useState<'sw' | 'en'>(() => {
    try { return localStorage.getItem('eco-connect-language') === 'en' ? 'en' : 'sw'; }
    catch { return 'sw'; }
  });

  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    let checking = false;
    const checkForUpdates = async () => {
      if (!active || checking || document.visibilityState === 'hidden') return;
      checking = true;
      try {
        const update = await check();
        if (active) setAvailable(update);
      } catch {
        // Update checks must not interrupt normal app use.
      } finally {
        checking = false;
      }
    };
    void checkForUpdates();
    const interval = window.setInterval(() => void checkForUpdates(), 5 * 60 * 1000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void checkForUpdates();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'eco-connect-language') setLanguage(event.newValue === 'en' ? 'en' : 'sw');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  if (!isTauri() || !available) return null;

  const installUpdate = async () => {
    if (!available || installing) return;
    setInstalling(true);
    setMessage('');
    try {
      await available.downloadAndInstall();
      await relaunch();
    } catch (error) {
      setMessage(language === 'sw' ? 'Imeshindikana' : 'Failed');
      setInstalling(false);
      console.error('ECO CONNECT desktop update failed:', error);
    }
  };

  return (
    <div style={{ position: 'fixed', right: 12, bottom: 12, zIndex: 99999, fontFamily: 'inherit' }}>
      <button
        type="button"
        onClick={installUpdate}
        disabled={installing}
        title={language === 'sw' ? `Toleo jipya ${available.version} linapatikana. Sasisha.` : `Version ${available.version} is available. Update.`}
        aria-label={language === 'sw' ? 'Sasisha ECO CONNECT' : 'Update ECO CONNECT'}
        style={{
          border: '1px solid rgba(255,255,255,.16)',
          borderRadius: 999,
          padding: '5px 9px',
          minHeight: 0,
          background: '#123b2b',
          color: '#fff',
          boxShadow: '0 2px 8px rgba(0,0,0,.14)',
          fontSize: 10,
          lineHeight: 1.2,
          fontWeight: 600,
          letterSpacing: 0,
          cursor: installing ? 'wait' : 'pointer',
          opacity: installing ? .85 : 1,
        }}
      >
        {installing ? (language === 'sw' ? 'Inasasisha…' : 'Updating…') : (message || 'Update')}
      </button>
    </div>
  );
}
