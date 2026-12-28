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
        // Keep the app usable if the update endpoint or network is unavailable.
      } finally {
        checking = false;
      }
    };

    // Check as soon as the desktop app opens.
    void checkForUpdates();

    // Check periodically so an app left open can still discover a new release.
    const interval = window.setInterval(() => void checkForUpdates(), 30 * 60 * 1000);

    // Check again when the user returns to the desktop app.
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void checkForUpdates();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Keep the updater notice bilingual when the language is changed elsewhere.
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'eco-connect-language') {
        setLanguage(event.newValue === 'en' ? 'en' : 'sw');
      }
    };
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
    setMessage(language === 'sw' ? 'Inapakua na kusakinisha...' : 'Downloading and installing...');
    try {
      await available.downloadAndInstall();
      setMessage(language === 'sw' ? 'Imekamilika. Mfumo unafunguliwa upya...' : 'Complete. Restarting ECO CONNECT...');
      await relaunch();
    } catch (error) {
      setMessage((language === 'sw' ? 'Usasishaji umeshindikana: ' : 'Update failed: ') + String(error));
      setInstalling(false);
    }
  };

  return (
    <div style={{ position: 'fixed', right: 16, bottom: 16, zIndex: 99999, fontFamily: 'inherit' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, maxWidth: 'min(420px, calc(100vw - 32px))', padding: '10px 12px', borderRadius: 12, background: '#123b2b', color: '#fff', boxShadow: '0 6px 22px rgba(0,0,0,.2)' }}>
        <span style={{ fontSize: 13, lineHeight: 1.4 }}>
          {message || (language === 'sw' ? `Toleo jipya ${available.version} linapatikana.` : `Version ${available.version} is available.`)}
        </span>
        <button type="button" onClick={installUpdate} disabled={installing} style={{ flexShrink: 0, border: 0, borderRadius: 8, padding: '9px 12px', background: '#fff', color: '#123b2b', fontWeight: 700, cursor: installing ? 'wait' : 'pointer' }}>
          {installing ? (language === 'sw' ? 'Inasasisha...' : 'Updating...') : (language === 'sw' ? 'Sasisha' : 'Update')}
        </button>
      </div>
    </div>
  );
}
