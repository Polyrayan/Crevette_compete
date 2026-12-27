import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { View } from '../engine/types';
import type { ToHost } from '../net/messages';
import { cleanCode, supported } from '../net/peer';
import { stepOf } from '../net/room';
import { Finale } from './finale';
import { Home } from './home';
import { Button, euros, Sheet, TableContext, Timer, useTable } from './kit';
import { Lobby, TvHelp } from './lobby';
import { Manage } from './manage';
import { isLessonUrl, Practice } from './practice';
import { Reveal } from './reveal';
import { News, Recap, Setup, Voting } from './rounds';
import { guestSession, hostSession, type Handlers, type Session, type Status } from './session';
import { buzz, play, soundOn, toggleSound } from './sound';
import { clearHost, clearSeat, leaveSeat, loadHost, loadOldSeat, loadPrefs, loadSeat, storePrefs } from './storage';
import { TV_HASH } from './tv';
import { Tutorial } from './tutorial';
import { useWakeLock } from './wakelock';

/** Code reçu par lien. L'adresse du tutoriel n'en est pas un. */
const urlCode = () => (isLessonUrl() ? '' : cleanCode(location.hash.slice(1)));

const forgetUrlCode = () => history.replaceState(null, '', location.pathname);

export function App() {
  const session = useRef<Session | null>(null);
  const [table, setTable] = useState<{ view: View; deadline: number | null } | null>(null);
  const [status, setStatus] = useState<{ kind: Status; detail?: string }>({ kind: 'connecting' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(supported() ? null : 'Ce navigateur ne sait pas relier les téléphones. Essaie Chrome ou Safari à jour.');
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [refusals, setRefusals] = useState(0);
  const [rules, setRules] = useState(false);
  const [tried, setTried] = useState(''); // code tapé à la main : on le garde si la table refuse le pseudo
  const [practice, setPractice] = useState(isLessonUrl);
  const say = useCallback((text: string) => setToast({ text, id: Date.now() }), []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 3200); return () => clearTimeout(timer); }, [toast]);

  const handlers: Handlers = {
    onView: (view) => { setBusy(false); setTried(''); setTable({ view, deadline: view.remaining === null || view.paused ? null : performance.now() + view.remaining }); },
    onStatus: (kind, detail) => setStatus({ kind, detail }),
    onNote: say,
    onError: (message) => { say(message); setRefusals((n) => n + 1); },
    onEnd: (message) => { session.current = null; setTable(null); setBusy(false); setNotice(message); },
  };
  const open = (next: Session) => { session.current?.dispose(); session.current = next; setNotice(null); };
  const stopPractice = () => { setPractice(false); if (isLessonUrl()) forgetUrlCode(); };
  const learn = () => { setRules(false); setPractice(true); };
  const quit = () => { session.current?.leave(); session.current = null; setTable(null); forgetUrlCode(); };

  // Après un rechargement, chacun retrouve sa place tout seul.
  useEffect(() => {
    const seat = loadSeat(); const host = loadHost();
    if (seat && (!urlCode() || urlCode() === seat.code)) { setBusy(true); open(guestSession(seat, handlers)); }
    else if (host && !urlCode() && wasHosting()) open(hostSession(host, handlers));
    return () => session.current?.dispose();
  }, []);
  useEffect(() => { if (table?.view.phase === 'lobby' && !practice && !loadPrefs().tutorial) setRules(true); }, [Boolean(table)]);
  useEffect(() => { const follow = () => { if (isLessonUrl()) setPractice(true); }; window.addEventListener('hashchange', follow); return () => window.removeEventListener('hashchange', follow); }, []);
  // On peut s'entraîner en attendant les autres : la vraie partie reprend la main dès qu'elle commence.
  const started = Boolean(table && table.view.phase !== 'lobby');
  useEffect(() => { if (started && (practice || rules)) { stopPractice(); setRules(false); say('La vraie partie commence !'); } }, [started]);
  // Page ressortie du cache par « Retour » : les connexions sont mortes, on repart de la sauvegarde.
  useEffect(() => {
    const revive = (event: PageTransitionEvent) => { if (event.persisted) location.reload(); };
    window.addEventListener('pageshow', revive);
    return () => window.removeEventListener('pageshow', revive);
  }, []);
  useWakeLock(Boolean(table));

  const send = (message: ToHost) => session.current?.send(message);
  const overlay = practice ? <Practice onClose={stopPractice} say={say} /> : rules && <Tutorial onPractice={started ? undefined : learn} onClose={() => { setRules(false); storePrefs({ tutorial: true }); }} />;
  const bubble = toast && <div class="toast" role="status" key={toast.id}>{toast.text}</div>;

  if (!table || !session.current) {
    const host = loadHost(); const old = loadOldSeat();
    if (busy) return <main class="screen loading"><div class="swim" /><h1 class="title">On enfile les bottes…</h1><p class="lead">{status.detail ?? 'Connexion à la table'}</p><button type="button" class="link" onClick={() => { session.current?.dispose(); session.current = null; leaveSeat(); setTried(''); setBusy(false); }}>Annuler</button></main>;
    return (
      <>
        <Home code={urlCode() || tried} notice={notice} resumeHost={host?.code ?? null} resumeSeat={old && old.code !== host?.code ? old : null} onRules={() => setRules(true)} onLearn={learn} onScreen={() => { location.hash = TV_HASH; }}
          onCreate={(me) => { forgetUrlCode(); clearHost(); clearSeat(); markHosting(); open(hostSession(me, handlers)); }}
          onJoin={(me) => { setTried(me.code); setBusy(true); setStatus({ kind: 'connecting' }); open(guestSession(me, handlers)); }}
          onResumeHost={() => { if (host) { forgetUrlCode(); clearSeat(); markHosting(); open(hostSession(host, handlers)); } }}
          onResumeSeat={() => { if (old) { setBusy(true); open(guestSession(old, handlers)); } }} />
        {overlay}{bubble}
      </>
    );
  }
  const { view } = table;
  return (
    <TableContext.Provider value={{ ...table, refusals, isHost: session.current.isHost, code: session.current.code(), send, openRules: () => setRules(true), say }}>
      <div class={`stage p-${view.phase}`}>
        {view.phase !== 'end' && <Hud onQuit={quit} />}
        <Cues />
        <Screen onToast={say} onQuit={quit} />
        {status.kind === 'lost' && <div class="banner" role="alert">{status.detail}</div>}
        {status.kind === 'connecting' && session.current.isHost && <div class="banner late" role="status">On installe la table… Les autres pourront entrer dans un instant.</div>}
        {view.paused && status.kind !== 'lost' && <Paused />}
      </div>
      {overlay}{bubble}
    </TableContext.Provider>
  );
}
const wasHosting = () => { try { return sessionStorage.getItem('crevettes.hosting') !== null; } catch { return false; } };
const markHosting = () => { try { sessionStorage.setItem('crevettes.hosting', '1'); } catch { /* navigation privée : pas de reprise automatique */ } };

function Screen({ onToast, onQuit }: { onToast: (text: string) => void; onQuit: () => void }) {
  const { view } = useTable();
  switch (view.phase) {
    case 'lobby': return <Lobby onToast={onToast} />;
    case 'setup': return <Setup />;
    case 'plea': case 'vote': case 'decree': case 'voteResult': return <Voting />;
    case 'jt': return <News />;
    case 'manage': return <Manage key={view.round} />;
    case 'reveal': return <Reveal />;
    case 'recap': return <Recap />;
    case 'end': return <Finale onQuit={onQuit} />;
  }
}

/** Sons et vibrations aux changements d'étape. */
export function Cues() {
  const { view } = useTable();
  useEffect(() => {
    if (view.phase === 'jt') play('news');
    if (view.phase === 'vote' || view.phase === 'plea') play('gavel');
    if (view.phase === 'voteResult') play('drum');
    if (['jt', 'vote', 'manage', 'plea', 'decree'].includes(view.phase)) buzz(40);
  }, [view.phase, view.round]);
  return null;
}

function Hud({ onQuit }: { onQuit: () => void }) {
  const { view, isHost, send, code, openRules } = useTable();
  const [menu, setMenu] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [tv, setTv] = useState(false);
  const [sound, setSound] = useState(soundOn());
  const inGame = view.round > 0;
  const mine = view.players.find((p) => p.id === view.you)?.answered ?? false;
  return (
    <header class="hud">
      {view.remaining === null ? <span class="hud-code">Table {code}</span> : <Timer hush={mine || view.phase === 'reveal'} />}
      {inGame && <div class="hud-round" aria-label={`Manche ${view.round} sur ${view.rounds}`}>{Array.from({ length: view.rounds }, (_, i) => <i key={i} class={i + 1 < view.round ? 'past' : i + 1 === view.round ? 'now' : ''} />)}</div>}
      {inGame && <b class="hud-cash">{view.me.cash < 0 ? '? €' : euros(view.me.cash)}</b>}
      <button type="button" class="round" aria-label="Menu" onClick={() => setMenu(true)}>≡</button>
      {tv && <TvHelp code={code} onClose={() => setTv(false)} />}
      {menu && (
        <Sheet title={leaving ? 'Tu quittes la table ?' : `Table ${code}`} onClose={() => { setMenu(false); setLeaving(false); }}>
          {leaving ? (
            <div class="menu"><p class="lead">{isHost ? 'Tu es l’hôte : si tu pars, la partie s’arrête pour tout le monde.' : 'Tu pourras revenir avec le même pseudo.'}</p><Button big tone="coral" onPress={onQuit}>Oui, quitter</Button><Button big tone="cream" onPress={() => setLeaving(false)}>Non, je reste</Button></div>
          ) : (
            <div class="menu">
              {isHost && inGame && <Button big tone="yolk" onPress={() => { send({ t: view.paused ? 'resume' : 'pause' }); setMenu(false); }}>{view.paused ? 'Reprendre' : 'Pause'}</Button>}
              {isHost && inGame && <Button big tone="cream" onPress={() => { send({ t: 'skip', step: stepOf(view) }); setMenu(false); }}>Passer cette étape</Button>}
              <Button big tone="cream" onPress={() => setSound(toggleSound())}>Son : {sound ? 'activé' : 'coupé'}</Button>
              <Button big tone="cream" onPress={() => { setMenu(false); openRules(); }}>Comment on joue ?</Button>
              <Button big tone="cream" onPress={() => { setMenu(false); setTv(true); }}>Afficher sur la télé</Button>
              <Button big tone="coral" onPress={() => setLeaving(true)}>Quitter la table</Button>
            </div>
          )}
        </Sheet>
      )}
    </header>
  );
}

function Paused() {
  const { isHost, send, view } = useTable();
  const away = view.players.filter((p) => !p.connected);
  return (
    <div class="veil center"><div class="paper"><h2>Pause apéro</h2><p>{away.length ? `Pas encore là : ${away.map((p) => p.name).join(', ')}.` : 'Tout le monde est là.'}</p>{isHost ? <Button big tone="yolk" onPress={() => send({ t: 'resume' })}>Reprendre</Button> : <p>L’hôte relance la partie.</p>}</div></div>
  );
}
