// Pièces communes à tous les écrans.
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import type { PublicPlayer, View } from '../engine/types';
import type { ToHost } from '../net/messages';
import { Face, type Mood } from './art';
import { play, unlock } from './sound';

export interface Table { view: View; deadline: number | null; /** Nombre de refus reçus de l'arbitre. */ refusals: number; isHost: boolean; code: string; send: (message: ToHost) => void; openRules: () => void; say: (text: string) => void }
export const TableContext = createContext<Table>(null!);
export const useTable = (): Table => useContext(TableContext);
export const who = (view: View, id: string | undefined | null): PublicPlayer | undefined => view.players.find((p) => p.id === id);
export const nameOf = (view: View, id: string | undefined | null): string => (id === view.you ? 'Toi' : who(view, id)?.name ?? '?');
export const euros = (n: number): string => `${Math.round(n).toLocaleString('fr-FR')} €`;

type Tone = 'coral' | 'yolk' | 'sea' | 'ink' | 'cream' | 'plum';
export function Button({ tone = 'coral', big, onPress, disabled, children, label, class: extra = '' }: { tone?: Tone; big?: boolean; onPress: () => void; disabled?: boolean; children: ComponentChildren; label?: string; class?: string }) {
  return (
    <button type="button" class={`btn ${tone} ${big ? 'big' : ''} ${extra}`} disabled={disabled} aria-label={label} onClick={() => { unlock(); play('tap'); onPress(); }}>
      <span>{children}</span>
    </button>
  );
}

/** Secondes restantes, recalculées quatre fois par seconde. */
export function useSeconds(): { left: number | null; share: number } {
  const { view, deadline } = useTable();
  const [, refresh] = useState(0);
  useEffect(() => { const timer = setInterval(() => refresh((n) => n + 1), 250); return () => clearInterval(timer); }, []);
  if (view.remaining === null) return { left: null, share: 1 };
  const ms = view.paused || deadline === null ? view.remaining : Math.max(0, deadline - performance.now());
  return { left: Math.ceil(ms / 1000), share: Math.min(1, ms / (view.duration ?? 1)) };
}
export function Timer({ hush }: { hush?: boolean }) {
  const { view } = useTable();
  const { left, share } = useSeconds();
  const urgent = left !== null && left <= 5 && !view.paused;
  useEffect(() => { if (urgent && left && !hush) play('tick'); }, [left, urgent, hush]);
  if (left === null) return null;
  return (
    <div class={`timer ${urgent && !hush ? 'urgent' : ''}`} role="timer" aria-label={`${left} secondes`}>
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" /><circle class="run" cx="24" cy="24" r="20" pathLength="100" stroke-dasharray={`${share * 100} 100`} /></svg>
      <b>{view.paused ? 'II' : left}</b>
    </div>
  );
}

export function Seat({ player, mood, size = 54, note, me }: { player: PublicPlayer; mood?: Mood; size?: number; note?: ComponentChildren; me?: boolean }) {
  return (
    <div class={`seat ${player.connected ? '' : 'away'} ${me ? 'me' : ''}`}>
      <Face id={player.avatar} mood={player.connected ? mood : 'sleep'} size={size} />
      <span class="seat-name">{player.name}</span>
      {note && <span class="seat-note">{note}</span>}
    </div>
  );
}

/** Panneau qui monte du bas de l'écran. */
export function Sheet({ title, onClose, back, children }: { title: string; onClose: () => void; back?: () => void; children: ComponentChildren }) {
  const node = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    node.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); before?.focus?.(); };
  }, []);
  return (
    <div class="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div class="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={node}>
        <header>
          {back ? <button type="button" class="round" aria-label="Retour" onClick={back}>‹</button> : <i />}
          <h2>{title}</h2>
          <button type="button" class="round" aria-label="Fermer" onClick={onClose}>×</button>
        </header>
        <div class="sheet-body">{children}</div>
      </div>
    </div>
  );
}

/** Un choix dans une liste : dessin à gauche, texte, prix à droite. */
export function Choice({ art, title, sub, price, onPress, disabled, active, tone = '' }: { art?: ComponentChildren; title: ComponentChildren; sub?: ComponentChildren; price?: ComponentChildren; onPress: () => void; disabled?: boolean; active?: boolean; tone?: string }) {
  return (
    <button type="button" class={`choice ${tone} ${active ? 'on' : ''}`} disabled={disabled} aria-pressed={active} onClick={() => { unlock(); play('tap'); onPress(); }}>
      {art && <span class="choice-art">{art}</span>}
      <span class="choice-text"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {price && <span class="choice-price">{price}</span>}
    </button>
  );
}

/** Qui a répondu ? Une rangée de têtes qui s'allument. */
export function Waiting() {
  const { view } = useTable();
  const missing = view.players.filter((p) => p.connected && !p.answered && p.id !== view.you);
  return (
    <div class="waiting" aria-live="polite">
      <div class="heads">{view.players.map((p) => <span key={p.id} class={p.answered ? 'done' : ''}><Face id={p.avatar} size={34} mood={p.connected ? 'ok' : 'sleep'} /></span>)}</div>
      <p>{missing.length === 0 ? 'Tout le monde est prêt !' : missing.length <= 2 ? `On attend ${missing.map((p) => p.name).join(' et ')}…` : `On attend ${missing.length} joueurs…`}</p>
    </div>
  );
}

/** « J'ai lu » : avance dès que toute la table a appuyé. */
export function ReadyBar({ label = 'Compris !', tone = 'yolk' }: { label?: string; tone?: Tone }) {
  const { view, send } = useTable();
  const mine = who(view, view.you)?.answered;
  return <footer class="dock">{mine ? <Waiting /> : <Button big tone={tone} onPress={() => send({ t: 'ready' })}>{label}</Button>}</footer>;
}
