// Une session = une place à table. L'hôte et les invités offrent la même interface aux écrans.
import type { BoardView, View } from '../engine/types';
import type { FromHost, ToHost } from '../net/messages';
import { host, join, newCode, newToken, type GuestLink, type HostLink } from '../net/peer';
import { Room, type Snapshot } from '../net/room';
import { clearHost, clearSeat, loadRecent, rememberEvents, storeHost, storeSeat } from './storage';

export type Status = 'connecting' | 'online' | 'lost';
export interface Handlers {
  onView: (view: View) => void; onStatus: (status: Status, detail?: string) => void; onError: (message: string) => void; onNote: (message: string) => void;
  /** La session est finie : retour à l'accueil avec un message. */
  onEnd: (message: string | null) => void;
}
export interface Session { isHost: boolean; code: () => string; send: (message: ToHost) => void; leave: () => void; dispose: () => void }

const ME = 'hote';
const TICK_MS = 250;

export function hostSession(start: { name: string; avatar: string } | { code: string; snapshot: Snapshot }, on: Handlers): Session {
  const resume = 'snapshot' in start;
  let code = resume ? start.code : newCode();
  let link: HostLink | null = null;
  const room = new Room({
    newToken, recentEvents: loadRecent,
    send: (conn, message) => { if (conn === ME) receive(message); else link?.send(conn, message); },
    onChange: () => { storeHost(code, room.snapshot()); rememberEvents(room.state.usedEvents); },
  }, resume ? start.snapshot : undefined);
  function receive(message: FromHost): void {
    if (message.t === 'view') on.onView(message.view);
    if (message.t === 'note') on.onNote(message.message);
    if (message.t === 'error' || message.t === 'refused') on.onError(message.message);
  }
  on.onStatus('connecting');
  link = host({
    code, resume,
    onOpen: (real) => { code = real; storeHost(code, room.snapshot()); on.onStatus('online'); },
    onMessage: (conn, message) => room.receive(conn, message),
    onLeave: (conn) => room.disconnected(conn),
    onTrouble: (text) => on.onStatus('lost', text),
  });
  const seat = resume ? Object.keys(room.tokens).find((t) => room.tokens[t] === room.state.hostId) : undefined;
  room.receive(ME, seat ? { t: 'join', token: seat } : { t: 'join', ...(resume ? {} : start) });

  const clock = setInterval(() => room.tick(), TICK_MS);
  // Écran de l'hôte masqué : la partie se met en pause toute seule, et repart à son retour.
  let autoPaused = false;
  const visibility = () => {
    if (document.hidden && room.state.paused === null && room.state.deadline !== null) { autoPaused = true; room.receive(ME, { t: 'pause' }); }
    else if (!document.hidden && autoPaused) { autoPaused = false; room.receive(ME, { t: 'resume' }); }
  };
  document.addEventListener('visibilitychange', visibility);
  const suspend = () => link?.suspend();
  window.addEventListener('pagehide', suspend);
  const stop = () => { clearInterval(clock); document.removeEventListener('visibilitychange', visibility); window.removeEventListener('pagehide', suspend); link?.close(); };
  return {
    isHost: true, code: () => code,
    send: (message) => room.receive(ME, message),
    leave: () => { room.close(); clearHost(); stop(); },
    dispose: stop,
  };
}

export function guestSession(seat: { code: string; name: string; avatar?: string; token?: string }, on: Handlers): Session {
  let token = seat.token; let over = false;
  const finish = (message: string | null, forget: boolean) => { over = true; link.close(); if (forget) clearSeat(); on.onEnd(message); };
  on.onStatus('connecting');
  const link: GuestLink = join({
    code: seat.code, patient: Boolean(token),
    onOpen: () => { on.onStatus('online'); link.send({ t: 'join', name: seat.name, avatar: seat.avatar, token }); },
    onLost: () => { if (!over) on.onStatus('lost', 'Connexion perdue. On te rebranche…'); },
    onMissing: () => finish(`Aucune table avec le code ${seat.code}. Vérifie les lettres, et que le jeu est affiché sur le téléphone de l’hôte.`, Boolean(seat.token)),
    onMessage: (raw) => {
      if (over) return;
      const message = raw as FromHost;
      switch (message?.t) {
        case 'welcome': token = message.token; storeSeat({ code: seat.code, token, name: seat.name }); break;
        case 'view': on.onView(message.view); break;
        case 'note': on.onNote(message.message); break;
        case 'error': on.onError(message.message); break;
        case 'refused': finish(message.message, Boolean(seat.token)); break;
        case 'kicked': finish('L’hôte a libéré ta place.', true); break;
        case 'closed': finish('L’hôte a fermé la table. À la prochaine marée !', true); break;
        case 'replaced': finish('Tu joues maintenant depuis un autre écran.', false); break;
        default:
      }
    },
  });
  return {
    isHost: false, code: () => seat.code,
    send: (message) => link.send(message),
    leave: () => { over = true; link.send({ t: 'leave' }); clearSeat(); link.close(); },
    dispose: () => { over = true; link.close(); },
  };
}

/** La télé : même code que les joueurs, mais elle regarde seulement. patient : elle vient d'être rechargée, l'hôte aussi peut-être, donc on insiste. */
export function screenSession(code: string, patient: boolean, on: { onView: (view: BoardView) => void; onStatus: Handlers['onStatus']; onEnd: (message: string) => void }): { dispose: () => void } {
  let over = false;
  const finish = (message: string) => { over = true; link.close(); on.onEnd(message); };
  on.onStatus('connecting');
  const link: GuestLink = join({
    code, patient,
    onOpen: () => { on.onStatus('online'); link.send({ t: 'watch' }); },
    onLost: () => { if (!over) on.onStatus('lost', 'Connexion perdue. On rebranche l’antenne…'); },
    onMissing: () => finish(`Aucune table avec le code ${code}. Vérifie les lettres, et que le jeu est affiché sur le téléphone de l’hôte.`),
    onMessage: (raw) => {
      if (over) return;
      const message = raw as FromHost;
      if (message?.t === 'board') on.onView(message.view);
      if (message?.t === 'refused') finish(message.message);
      if (message?.t === 'closed') finish('L’hôte a fermé la table. À la prochaine marée !');
    },
  });
  return { dispose: () => { over = true; link.close(); } };
}
