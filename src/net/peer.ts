// Liaison directe entre les téléphones (WebRTC). PeerJS ne sert qu'à les mettre en relation.
import { Peer, type DataConnection, type PeerOptions } from 'peerjs';

const PREFIX = 'crevettes-de-compete-v1-';
const LETTERS = 'BCDFGHJKLMNPRSTVZ'; // sans voyelles : pas de gros mots, pas de confusion à l'oral
const PING_MS = 3000; const DEAD_MS = 10_000; const RETRY_MS = 2000; const OPEN_MS = 12_000; const FAREWELL_MS = 400;
const PATIENCE_MS = 8000; const SHORT_OPEN_MS = 5000; // hôte introuvable : il envoie peut-être l'invitation, son téléphone dort. On insiste un peu
const NAP_MS = 5000; // au-delà, le lien avec le service de rencontre a pu mourir sans prévenir
const MAX_CODE_TRIES = 45; // si l'onglet a été tué, le serveur garde le code réservé un moment

/**
 * Vide = réglages de PeerJS, qui comprennent un relais TURN public.
 * Pour un relais à toi : { config: { iceServers: [{ urls: 'turn:…', username: '…', credential: '…' }] } }
 */
const PEER_OPTIONS: PeerOptions = {};

export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const newToken = (): string => Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
/** Les lettres possibles d'un code, pour le clavier à l'écran de la télé. */
export const CODE_LETTERS = LETTERS.split('');
export const cleanCode = (text: unknown): string => String(text ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
export const supported = (): boolean => typeof RTCPeerConnection === 'function';

export interface HostLink { send: (conn: string, message: unknown) => void; close: () => void; suspend: () => void }
interface HostHandlers {
  code: string; resume: boolean;
  onOpen: (code: string) => void; onMessage: (conn: string, message: unknown) => void; onLeave: (conn: string) => void; onTrouble: (text: string) => void;
}

export function host({ code, resume, onOpen, onMessage, onLeave, onTrouble }: HostHandlers): HostLink {
  let peer: Peer | null = null; let closed = false; let count = 0; let tries = 0; let claimed = resume;
  const links = new Map<string, { link: DataConnection; seen: number }>();
  const drop = (conn: string) => {
    const entry = links.get(conn);
    if (!entry) return;
    links.delete(conn);
    entry.link.close();
    onLeave(conn);
  };
  const accept = (link: DataConnection) => {
    count += 1;
    const conn = `c${count}`;
    link.on('open', () => links.set(conn, { link, seen: Date.now() }));
    link.on('data', (raw) => {
      const entry = links.get(conn);
      if (!entry) return;
      entry.seen = Date.now();
      if ((raw as { t?: string } | null)?.t === 'ping') void link.send({ t: 'pong' }); else onMessage(conn, raw);
    });
    link.on('close', () => drop(conn));
    link.on('error', () => drop(conn));
  };
  const open = () => {
    if (closed) return;
    const mine = new Peer(PREFIX + code, PEER_OPTIONS);
    peer = mine;
    let opened = false;
    mine.on('open', () => { opened = true; tries = 0; claimed = true; onOpen(code); });
    mine.on('connection', accept);
    // La partie continue sans le service de rencontre ; on s'y rattache pour les retours.
    mine.on('disconnected', () => { setTimeout(() => { if (!closed && !mine.destroyed && mine.disconnected) mine.reconnect(); }, RETRY_MS); });
    mine.on('error', (error) => {
      if (error.type === 'unavailable-id' && opened) return; // en pleine partie, on garde les joueurs : « disconnected » réessaiera
      if (error.type === 'unavailable-id') {
        mine.destroy();
        if (!claimed) code = newCode();
        tries += 1;
        if (tries > MAX_CODE_TRIES) onTrouble('Ce code est occupé. Crée une nouvelle partie.');
        else setTimeout(open, claimed ? RETRY_MS : 100);
        return;
      }
      if (mine.destroyed) setTimeout(open, RETRY_MS);
      if (!links.size) onTrouble('Pas de réseau pour l’instant. On réessaie…');
    });
  };
  const refresh = () => links.forEach((entry) => { entry.seen = Date.now(); });
  let lastPulse = Date.now();
  const pulse = setInterval(() => {
    const slept = Date.now() - lastPulse > PING_MS * 2; // le téléphone hôte dormait : on laisse aux autres le temps de se manifester
    lastPulse = Date.now();
    if (slept) refresh();
    else [...links].forEach(([conn, entry]) => { if (Date.now() - entry.seen > DEAD_MS) drop(conn); });
  }, PING_MS);
  // Se réinscrire ne coupe aucun joueur, et permet aux absents de revenir.
  const renew = () => { if (!closed && peer?.open) { peer.disconnect(); peer.reconnect(); } };
  let hiddenAt = 0;
  const wake = () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    refresh();
    if (hiddenAt && Date.now() - hiddenAt > NAP_MS) renew();
  };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', renew);
  open();
  return {
    send: (conn, message) => { const entry = links.get(conn); if (entry?.link.open) void entry.link.send(message); },
    close: () => { closed = true; clearInterval(pulse); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', renew); setTimeout(() => peer?.destroy(), FAREWELL_MS); },
    suspend: () => { closed = true; peer?.destroy(); }, // libère le code tout de suite, pour le reprendre après un rechargement
  };
}

export interface GuestLink { send: (message: unknown) => void; close: () => void }
interface GuestHandlers {
  code: string;
  /** Reprise d'une place : l'hôte est peut-être en train de recharger, on insiste. */
  patient: boolean;
  onOpen: () => void; onMessage: (message: unknown) => void; onLost: () => void; onMissing: () => void;
}

export function join({ code, patient, onOpen, onMessage, onLost, onMissing }: GuestHandlers): GuestLink {
  let peer: Peer | null = null; let link: DataConnection | null = null; let closed = false; let everOpen = patient; let seen = 0; let checking = false; let missedAt = 0;
  let pulse: ReturnType<typeof setInterval> | undefined; let retry: ReturnType<typeof setTimeout> | undefined; let giveUp: ReturnType<typeof setTimeout> | undefined;
  const missing = () => { // vrai : on renonce. Le service ne répond pas « inconnu » à chaque essai, on compte donc le temps
    if (everOpen || !missedAt || Date.now() - missedAt < PATIENCE_MS) return false;
    close(); onMissing();
    return true;
  };
  const lost = () => {
    if (closed || retry) return;
    clearInterval(pulse); clearTimeout(giveUp);
    if (missing()) return;
    if (everOpen || !missedAt) onLost();
    retry = setTimeout(() => { retry = undefined; open(); }, RETRY_MS);
    peer?.destroy();
  };
  const close = () => {
    closed = true;
    clearInterval(pulse); clearTimeout(retry); clearTimeout(giveUp);
    document.removeEventListener('visibilitychange', wake);
    setTimeout(() => peer?.destroy(), FAREWELL_MS);
  };
  const open = () => {
    if (closed) return;
    const me = new Peer(PEER_OPTIONS);
    peer = me;
    const mine = () => me === peer && !closed;
    giveUp = setTimeout(() => { if (mine()) lost(); }, missedAt && !everOpen ? SHORT_OPEN_MS : OPEN_MS);
    me.on('open', () => {
      if (!mine() || link?.open) return;
      const wire = me.connect(PREFIX + code, { reliable: true });
      link = wire;
      wire.on('open', () => {
        if (!mine()) return;
        clearTimeout(giveUp);
        everOpen = true; seen = Date.now(); checking = false;
        onOpen();
        clearInterval(pulse);
        pulse = setInterval(() => {
          if (Date.now() - seen > DEAD_MS) { if (checking) lost(); else { checking = true; seen = Date.now() - DEAD_MS + PING_MS; } }
          if (wire.open) void wire.send({ t: 'ping' });
        }, PING_MS);
      });
      wire.on('data', (raw) => {
        if (!mine()) return;
        seen = Date.now(); checking = false;
        if ((raw as { t?: string } | null)?.t !== 'pong') onMessage(raw);
      });
      wire.on('close', () => { if (mine()) lost(); });
      wire.on('error', () => { if (mine()) lost(); });
    });
    me.on('error', (error) => {
      if (!mine()) return;
      if (error.type === 'peer-unavailable') missedAt ||= Date.now();
      if (link?.open && error.type !== 'peer-unavailable') return; // seul le service de rencontre est tombé
      lost();
    });
  };
  // Au déverrouillage du téléphone, on vérifie tout de suite que l'hôte répond encore.
  const wake = () => { if (!document.hidden && link?.open) { seen = Date.now() - DEAD_MS + PING_MS; void link.send({ t: 'ping' }); } };
  document.addEventListener('visibilitychange', wake);
  open();
  return { send: (message) => { if (link?.open) void link.send(message); }, close };
}
