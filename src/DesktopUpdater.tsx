import { useEffect, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { relaunch } from '@tauri-apps/plugin-process';
import { check } from '@tauri-apps/plugin-updater';

export default function DesktopUpdater() {
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [message, setMessage] = useState('');
  const [available, setAvailable] = useState<Awaited<ReturnType<typeof check>>>(null);

  const checkForUpdates = async (silent = false) => {
    setChecking(true);
    if (!silent) setMessage('');
    setAvailable(null);
    try {
      const update = await check();
      if (!update) {
        if (!silent) setMessage('ECO CONNECT tayari iko kwenye toleo jipya zaidi.');
      } else {
        setAvailable(update);
        setMessage(`Toleo jipya ${update.version} linapatikana.`);
      }
    } catch (error) {
      if (!silent) setMessage(`Imeshindikana kuangalia masasisho: ${String(error)}`);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (!isTauri()) return;
    void checkForUpdates(true);
    // Check once whenever the desktop application starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isTauri()) return null;

  const checkForUpdatesButton = () => checkForUpdates(false);

  const installUpdate = async () => {
    if (!available) return;
    setInstalling(true);
    setMessage('Inapakua na kusakinisha toleo jipya. Tafadhali subiri...');
    try {
      await available.downloadAndInstall();
      setMessage('Usasishaji umekamilika. ECO CONNECT inafunguliwa upya...');
      await relaunch();
    } catch (error) {
      setMessage(`Usasishaji haujakamilika: ${String(error)}`);
      setInstalling(false);
    }
  };

  return (
    <aside style={{ position: 'fixed', right: 18, bottom: 18, zIndex: 99999, width: 'min(360px, calc(100vw - 36px))', fontFamily: 'inherit' }}>
      <div style={{ background: '#fff', color: '#172033', border: '1px solid #dce3ec', borderRadius: 14, boxShadow: '0 8px 28px rgba(15,23,42,.18)', padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 9 }}>
          <span style={{ width: 9, height: 9, borderRadius: 99, background: '#16a34a' }} />
          <strong style={{ fontSize: 14 }}>Masasisho ya ECO CONNECT</strong>
        </div>
        <button
          type="button"
          onClick={checkForUpdatesButton}
          disabled={checking || installing}
          style={{ width: '100%', border: 0, borderRadius: 9, padding: '10px 12px', background: '#14532d', color: '#fff', fontWeight: 700, cursor: checking || installing ? 'wait' : 'pointer', opacity: checking || installing ? .7 : 1 }}
        >
          {checking ? 'Inaangalia...' : 'Angalia masasisho'}
        </button>
        {message && <p role="status" style={{ fontSize: 12, lineHeight: 1.5, margin: '10px 0 0', overflowWrap: 'anywhere' }}>{message}</p>}
        {available && (
          <button
            type="button"
            onClick={installUpdate}
            disabled={installing}
            style={{ width: '100%', marginTop: 9, border: 0, borderRadius: 9, padding: '10px 12px', background: '#166534', color: '#fff', fontWeight: 700, cursor: installing ? 'wait' : 'pointer' }}
          >
            {installing ? 'Inasasisha...' : 'Sasisha sasa'}
          </button>
        )}
      </div>
    </aside>
  );
}
