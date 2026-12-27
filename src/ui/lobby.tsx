import qrcode from 'qrcode-generator';
import { useMemo, useState } from 'preact/hooks';
import { CONFIG } from '../config';
import { AVATARS } from '../content/avatars';
import { Face } from './art';
import { Button, Sheet, useTable } from './kit';
import { shareLink } from './share';
import { play } from './sound';

export const linkFor = (code: string) => `${location.origin}${location.pathname}#${code}`;

export function QrCode({ text }: { text: string }) {
  const path = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text); qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { d, n };
  }, [text]);
  return <svg class="qr" viewBox={`-2 -2 ${path.n + 4} ${path.n + 4}`} role="img" aria-label="QR code pour rejoindre la partie" shape-rendering="crispEdges"><path d={path.d} fill="#12284c" /></svg>;
}

/** Comment brancher la télé. Elle ne prend pas de place à table. */
export function TvHelp({ code, onClose }: { code: string; onClose: () => void }) {
  return (
    <Sheet title="Afficher sur la télé" onClose={onClose}>
      <p class="lead">La télé montre le plateau commun. Elle ne compte pas comme un joueur et ne révèle aucun secret.</p>
      <ol class="how">
        <li><b>1</b><span>Sur la télé, ou un ordinateur branché dessus, ouvre<strong>{`${location.host}${location.pathname}`.replace(/\/$/, '')}</strong></span></li>
        <li><b>2</b><span>Choisis <strong>Cet écran est la télé</strong></span></li>
        <li><b>3</b><span>Tape le code<strong class="how-code">{code}</strong></span></li>
      </ol>
    </Sheet>
  );
}

export function Lobby({ onToast }: { onToast: (text: string) => void }) {
  const { view, code, isHost, send, openRules } = useTable();
  const [picking, setPicking] = useState(false);
  const [tv, setTv] = useState(false);
  const url = linkFor(code);
  const missing = CONFIG.players.min - view.players.length;
  const share = async () => { const message = await shareLink({ text: `Rejoins ma table, code ${code} !`, url, fallback: `Donne le code : ${code}` }); if (message) onToast(message); };
  const minutes = Math.round((view.rounds * 2.7 + 2) * (view.pace === 'cool' ? 1.4 : 1));
  return (
    <main class="screen lobby">
      <section class="ticket">
        <div class="ticket-code"><small>Code de la table</small><strong aria-label={code.split('').join(' ')}>{code}</strong><Button tone="coral" onPress={() => void share()}>Inviter</Button></div>
        <QrCode text={url} />
      </section>
      {isHost && (
        <div class="settings">
              <div class="pills" role="group" aria-label="Durée">{CONFIG.game.rounds.map((n) => <button type="button" key={n} aria-pressed={view.rounds === n} onClick={() => send({ t: 'settings', rounds: n })}>{n} manches</button>)}</div>
              <div class="pills" role="group" aria-label="Rythme"><button type="button" aria-pressed={view.pace === 'normal'} onClick={() => send({ t: 'settings', pace: 'normal' })}>Normal</button><button type="button" aria-pressed={view.pace === 'cool'} onClick={() => send({ t: 'settings', pace: 'cool' })}>Tranquille</button></div>
          <p>{view.pace === 'cool' ? 'Plus de temps pour lire et choisir. Parfait en famille.' : `${CONFIG.timers.manage} secondes pour choisir ses deux actions.`}</p>
        </div>
      )}
      <section class="crew" aria-label="Joueurs">
        <h2>{view.players.length} à table <small>/ {CONFIG.players.max}</small></h2>
        <ul>
          {view.players.map((p) => (
            <li key={p.id} class={`${p.connected ? '' : 'away'} ${p.id === view.you ? 'me' : ''}`}>
              <button type="button" disabled={p.id !== view.you} onClick={() => setPicking(true)} aria-label={p.id === view.you ? 'Changer de crevette' : p.name}><Face id={p.avatar} size={72} /></button>
              <span>{p.name}</span>
              {p.id === view.hostId && <em>hôte</em>}
              {p.id === view.you && p.id !== view.hostId && <em>toi</em>}
              {isHost && p.id !== view.you && <button type="button" class="kick" aria-label={`Retirer ${p.name}`} onClick={() => send({ t: 'kick', id: p.id })}>×</button>}
            </li>
          ))}
          {isHost && view.players.length < CONFIG.players.max && (
            <li class="add"><button type="button" onClick={() => { play('plop'); send({ t: 'bot' }); }}><b>+</b></button><span>Robot</span></li>
          )}
        </ul>
      </section>
      <footer class="dock">
        {isHost ? (
          <>
            <Button big tone="yolk" disabled={missing > 0} onPress={() => send({ t: 'start' })}>{missing > 0 ? `Encore ${missing} joueur${missing > 1 ? 's' : ''}` : `Commencer · environ ${minutes} min`}</Button>
          </>
        ) : <p class="patience">L’hôte lance la partie quand tout le monde est là.<br />Touche ta crevette pour en changer.</p>}
        <div class="links"><button type="button" class="link" onClick={openRules}>Comment on joue ?</button><button type="button" class="link" onClick={() => setTv(true)}>Afficher sur la télé</button></div>
      </footer>
      {tv && <TvHelp code={code} onClose={() => setTv(false)} />}
      {picking && (
        <Sheet title="Choisis ta crevette" onClose={() => setPicking(false)}>
          <div class="wardrobe">
            {AVATARS.map((a) => {
              const owner = view.players.find((p) => p.avatar === a.id);
              return <button type="button" key={a.id} disabled={Boolean(owner) && owner!.id !== view.you} aria-pressed={owner?.id === view.you} onClick={() => { play('plop'); send({ t: 'avatar', avatar: a.id }); setPicking(false); }}><Face id={a.id} size={74} /><span>{a.name}</span></button>;
            })}
          </div>
        </Sheet>
      )}
    </main>
  );
}
