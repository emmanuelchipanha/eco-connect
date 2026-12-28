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
        // A network/update-service issue must never interrupt normal app use.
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
    setMessage(language === 'sw' ? 'Inaweka sasisho...' : 'Installing update...');
    try {
      // The app downloads and installs the signed update in the background.
      // The user never needs to find or run a separate installer file.
      await available.downloadAndInstall();
      setMessage(language === 'sw' ? 'Inafungua upya...' : 'Restarting...');
      await relaunch();
    } catch (error) {
      setMessage(language === 'sw' ? 'Imeshindikana. Jaribu tena.' : 'Update failed. Try again.');
      setInstalling(false);
      console.error('ECO CONNECT desktop update failed:', error);
    }
  };

  return (
    <div style={{ position: 'fixed', right: 18, bottom: 18, zIndex: 99999, fontFamily: 'inherit' }}>
      <button
        type="button"
        onClick={installUpdate}
        disabled={installing}
        title={language === 'sw' ? `Toleo jipya ${available.version} linapatikana. Bonyeza kusasisha.` : `Version ${available.version} is available. Click to update.`}
        aria-label={language === 'sw' ? 'Sasisha ECO CONNECT' : 'Update ECO CONNECT'}
        style={{
          border: '1px solid rgba(255,255,255,.22)',
          borderRadius: 999,
          padding: installing ? '9px 14px' : '9px 16px',
          background: '#123b2b',
          color: '#fff',
          boxShadow: '0 4px 16px rgba(0,0,0,.18)',
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: '.02em',
          cursor: installing ? 'wait' : 'pointer',
          opacity: installing ? .88 : 1,
        }}
      >
        {installing ? (message || (language === 'sw' ? 'Inasasisha...' : 'Updating...')) : (language === 'sw' ? '↻ Update' : '↻ Update')}
      </button>
    </div>
  );
}
