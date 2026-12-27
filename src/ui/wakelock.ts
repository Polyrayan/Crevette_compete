import { useEffect } from 'preact/hooks';

/** Garde l'écran allumé pendant la partie. Le verrou saute quand l'onglet est masqué : on le reprend au retour. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null; let over = false;
    const grab = async () => {
      if (document.hidden || over) return;
      try { lock = await navigator.wakeLock.request('screen'); if (over) void lock.release(); } catch { /* batterie faible ou refus : l'écran suit ses réglages habituels */ }
    };
    const back = () => { if (!document.hidden) void grab(); };
    void grab();
    document.addEventListener('visibilitychange', back);
    return () => { over = true; document.removeEventListener('visibilitychange', back); void lock?.release(); };
  }, [active]);
}
