// Sauvegardes locales. Le stockage peut être indisponible (navigation privée) : le jeu continue alors sans reprise.
import { CONFIG } from '../config';
import type { Snapshot } from '../net/room';

const MAX_AGE_MS = 6 * 60 * 60 * 1000;
type Store = 'localStorage' | 'sessionStorage';
function read<T>(store: Store, key: string): T | null {
  try { return JSON.parse(window[store].getItem(`crevettes.${key}`) ?? 'null') as T | null; } catch { return null; }
}
function write(store: Store, key: string, value: unknown): void {
  try {
    if (value === null) window[store].removeItem(`crevettes.${key}`);
    else window[store].setItem(`crevettes.${key}`, JSON.stringify(value));
  } catch { /* stockage plein ou bloqué : la reprise automatique est simplement perdue */ }
}
const fresh = <T extends { savedAt: number }>(value: T | null): T | null => (value && Date.now() - value.savedAt < MAX_AGE_MS ? value : null);

interface HostSave { code: string; snapshot: Snapshot; savedAt: number }
export const loadHost = (): HostSave | null => { const save = fresh(read<HostSave>('localStorage', 'host.v1')); return save?.snapshot?.state?.players ? save : null; };
export const storeHost = (code: string, snapshot: Snapshot): void => write('localStorage', 'host.v1', { code, snapshot, savedAt: Date.now() });
export const clearHost = (): void => write('localStorage', 'host.v1', null);

/** Place d'un invité. L'onglet prime (deux onglets = deux joueurs), l'appareil sert de secours si l'onglet a été fermé. */
export interface Seat { code: string; token: string; name: string; savedAt: number }
export const loadSeat = (): Seat | null => fresh(read<Seat>('sessionStorage', 'seat'));
export const loadOldSeat = (): Seat | null => fresh(read<Seat>('localStorage', 'seat'));
export const storeSeat = (seat: Omit<Seat, 'savedAt'>): void => { const value = { ...seat, savedAt: Date.now() }; write('sessionStorage', 'seat', value); write('localStorage', 'seat', value); };
/** Oublie la place dans cet onglet seulement : l'accueil propose encore de la reprendre. */
export const leaveSeat = (): void => write('sessionStorage', 'seat', null);
export const clearSeat = (): void => { write('sessionStorage', 'seat', null); write('localStorage', 'seat', null); };

interface Prefs { name: string; avatar: string; sound: boolean; tutorial: boolean }
export const loadPrefs = (): Prefs => ({ name: '', avatar: '', sound: true, tutorial: false, ...read<Partial<Prefs>>('localStorage', 'prefs') });
export const storePrefs = (patch: Partial<Prefs>): void => write('localStorage', 'prefs', { ...loadPrefs(), ...patch });

/** Événements vus récemment sur ce téléphone, pour varier d'une partie à l'autre. */
export const loadRecent = (): string[] => read<string[]>('localStorage', 'events') ?? [];
export const rememberEvents = (ids: string[]): void => {
  const old = loadRecent();
  const news = ids.filter((id) => !old.includes(id));
  if (news.length) write('localStorage', 'events', [...old, ...news].slice(-CONFIG.events.memory));
};
