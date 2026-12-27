// La télé du salon : le plateau commun, en grand. Elle regarde la partie sans jouer et ne reçoit rien de secret.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { BoardView, Player, View } from '../engine/types';
import { cleanCode, CODE_LETTERS, supported } from '../net/peer';
import { Cues } from './app';
import { Creature, Face } from './art';
import { TableContext, Timer, useTable } from './kit';
import { screenSession, type Status } from './session';
import { play, unlock } from './sound';
import { Scene } from './tv-scenes';
import { useWakeLock } from './wakelock';

export const TV_HASH = '#tv';
export const isTvUrl = (): boolean => /^#tv(=|$)/i.test(location.hash);
const codeInUrl = (): string => cleanCode(location.hash.split('=')[1]);
const WIDTH = 1280; const HEIGHT = 720;
const COLUMNS = 6;

// Les pièces partagées avec les téléphones attendent un joueur : la télé leur présente une chaise vide.
const NOBODY: Player = { id: '', name: '', avatar: '', bot: false, connected: true, left: false, cash: 0, basins: [], fridge: [], stats: {}, notes: [], intel: null, aid: null };
const asView = (board: BoardView): View => ({ ...board, you: '', me: NOBODY, plan: null, myVote: null });
const nothing = (): void => {};

/** Dessinée en 1280 x 720 puis agrandie : même mise en page sur toutes les télés. */
function useScale(): number {
  const measure = () => Math.min(innerWidth / WIDTH, innerHeight / HEIGHT);
  const [scale, setScale] = useState(measure);
  useEffect(() => { const fit = () => setScale(measure()); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  return scale;
}

export function Tv() {
  const [code, setCode] = useState(codeInUrl());
  const [table, setTable] = useState<{ view: View; deadline: number | null } | null>(null);
  const [status, setStatus] = useState<{ kind: Status; detail?: string }>({ kind: 'connecting' });
  const [notice, setNotice] = useState<string | null>(supported() ? null : 'Ce navigateur ne sait pas se relier aux téléphones. Branche plutôt un ordinateur sur la télé.');
  const scale = useScale();
  const restored = useRef(code); // code retrouvé dans l'adresse, après un rechargement
  const leave = () => { restored.current = ''; setTable(null); setCode(''); setNotice(null); setStatus({ kind: 'connecting' }); history.replaceState(null, '', TV_HASH); };
  // Les navigateurs n'autorisent le son qu'après un geste : n'importe quelle touche de la télécommande suffit.
  useEffect(() => {
    window.addEventListener('keydown', unlock); window.addEventListener('pointerdown', unlock);
    return () => { window.removeEventListener('keydown', unlock); window.removeEventListener('pointerdown', unlock); };
  }, []);
  useEffect(() => {
    document.documentElement.classList.add('tv-mode');
    return () => document.documentElement.classList.remove('tv-mode');
  }, []);
  useEffect(() => {
    if (code.length < 4 || !supported()) return undefined;
    history.replaceState(null, '', `${TV_HASH}=${code}`); // un rechargement retrouve la même table
    const session = screenSession(code, code === restored.current, {
      onView: (board) => setTable({ view: asView(board), deadline: board.remaining === null || board.paused ? null : performance.now() + board.remaining }),
      onStatus: (kind, detail) => setStatus({ kind, detail }),
      onEnd: (message) => { leave(); setNotice(message); },
    });
    return () => session.dispose();
  }, [code]);
  useWakeLock(Boolean(table));

  return (
    <div class={`tv-room ${table ? `tv-${table.view.phase}` : ''}`}>
      <div class="tv-canvas" style={{ '--k': scale }}>
        {table ? (
          <TableContext.Provider value={{ ...table, refusals: 0, isHost: false, code, send: nothing, openRules: nothing, say: nothing }}>
            <Cues />
            <Frame />
            {table.view.paused && status.kind !== 'lost' && <div class="tv-veil"><p>Pause apéro</p></div>}
          </TableContext.Provider>
        ) : code.length === 4 ? (
          <main class="tv-wait"><Creature species="crevette" tint="rose" size={220} /><h1>On oriente l’antenne…</h1><p>Table {code}</p><button type="button" class="tv-change" onClick={leave}>Changer de table</button></main>
        ) : <Keypad notice={notice} onCode={(next) => { setNotice(null); setStatus({ kind: 'connecting' }); setCode(next); }} />}
        {status.kind === 'lost' && <div class="tv-banner" role="alert"><span>{status.detail}</span>{table && <button type="button" class="tv-change" autofocus onClick={leave}>Changer de table</button>}</div>}
      </div>
    </div>
  );
}

/** Saisie du code à la télécommande : flèches et OK, souris, ou vrai clavier. */
function Keypad({ notice, onCode }: { notice: string | null; onCode: (code: string) => void }) {
  const [typed, setTyped] = useState('');
  const keys = useRef<HTMLDivElement>(null);
  const latest = useRef(''); // deux touches rapides arrivent avant que l'écran soit redessiné
  const write = (next: string) => { latest.current = next; setTyped(next); };
  const add = (letter: string) => {
    unlock(); play('plop');
    if (latest.current.length === 4) return;
    const next = latest.current + letter;
    write(next);
    if (next.length === 4) onCode(next);
  };
  const erase = () => write(latest.current.slice(0, -1));
  useEffect(() => { keys.current?.querySelector('button')?.focus(); }, []);
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };
      const buttons = [...(keys.current?.querySelectorAll('button') ?? [])];
      if (event.key in moves) { event.preventDefault(); buttons[Math.max(0, Math.min(buttons.length - 1, buttons.indexOf(document.activeElement as HTMLButtonElement) + moves[event.key]))]?.focus(); }
      else if (event.key === 'Backspace') { event.preventDefault(); erase(); }
      else if (CODE_LETTERS.includes(event.key.toUpperCase())) add(event.key.toUpperCase());
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });
  return (
    <main class="tv-keypad">
      <section>
        <Creature species="crevette" tint="rose" size={150} />
        <h1>Quelle table ?</h1>
        <p>Le code à 4 lettres est sur le téléphone de l’hôte.</p>
        <div class="tv-code" aria-label="Code de la table" aria-live="polite">{[0, 1, 2, 3].map((i) => <b key={i} class={i === typed.length ? 'next' : ''}>{typed[i] ?? ''}</b>)}</div>
        {notice && <p class="tv-notice" role="alert">{notice}</p>}
      </section>
      <div class="tv-keys" ref={keys}>
        {CODE_LETTERS.map((letter) => <button type="button" key={letter} onClick={() => add(letter)}>{letter}</button>)}
        <button type="button" aria-label="Effacer" onClick={erase}>⌫</button>
        <a href={location.pathname}>Je suis un joueur</a>
      </div>
    </main>
  );
}

/** Le cadre fixe : chrono, manche et code en haut, toute la table en bas. */
export function Frame() {
  const { view, code } = useTable();
  const { phase, round, rounds, players } = view;
  const answering = ['setup', 'plea', 'vote', 'decree', 'voteResult', 'jt', 'manage', 'recap'].includes(phase);
  const missing = players.filter((p) => p.connected && !p.answered);
  return (
    <>
      <header class="tv-top">
        <Timer hush />
        <b class="tv-name">Les Crevettes de Compète</b>
        {round > 0 && phase !== 'end' && <span class="tv-rounds"><span>Manche {round} sur {rounds}</span><i>{Array.from({ length: rounds }, (_, i) => <u key={i} class={i + 1 < round ? 'past' : i + 1 === round ? 'now' : ''} />)}</i></span>}
        {phase !== 'lobby' && <span class="tv-table">Table <b>{code}</b></span>}
      </header>
      <Scene />
      {answering && (
        <footer class="tv-crew">
          <ul class={players.length > 8 ? 'many' : ''}>{players.map((p) => <li key={p.id} class={`${p.answered ? 'done' : ''} ${p.connected ? '' : 'gone'}`}><Face id={p.avatar} size={62} mood={p.connected ? (p.answered ? 'smug' : 'ok') : 'sleep'} /><span>{p.name}</span></li>)}</ul>
          <p aria-live="polite">{missing.length === 0 ? 'Tout le monde est prêt !' : missing.length <= 2 ? `On attend ${missing.map((p) => p.name).join(' et ')}…` : `On attend ${missing.length} joueurs`}</p>
        </footer>
      )}
    </>
  );
}
