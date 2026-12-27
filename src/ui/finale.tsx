import { useEffect, useState } from 'preact/hooks';
import { TRICKS } from '../content/labels';
import { Emo, Face } from './art';
import { Button, euros, nameOf, useTable, who } from './kit';
import { buzz, play } from './sound';

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({ left: (i * 37) % 100, delay: (i % 12) * 0.18, tint: ['#ffc93c', '#fff3dc', '#0fa3a3', '#ff8f8a', '#b98be0'][i % 5], spin: (i % 5) * 70 }));

/** Du dernier au premier, un par un ; les deux premiers ensemble, car dévoiler le 2e trahirait le gagnant. */
export function useUnveiling(players: number): { shown: number; last: boolean; done: boolean; skip: () => void } {
  const [shown, setShown] = useState(0);
  const steps = Math.max(1, players - 2);
  const done = shown > steps;
  useEffect(() => {
    if (done) { play('win'); buzz(180); return undefined; }
    play(shown === steps ? 'drum' : 'plop');
    const timer = setTimeout(() => setShown(shown + 1), shown === steps ? 2200 : Math.min(1300, 9000 / players));
    return () => clearTimeout(timer);
  }, [shown]);
  return { shown, last: shown === steps, done, skip: () => setShown(players) };
}
export const Confetti = () => <div class="confetti" aria-hidden="true">{CONFETTI.map((c, i) => <i key={i} style={{ left: `${c.left}%`, background: c.tint, animationDelay: `${c.delay}s`, '--spin': `${c.spin}deg` }} />)}</div>;

export function Finale({ onQuit }: { onQuit: () => void }) {
  const { view, isHost, send } = useTable();
  const final = view.final!;
  const [page, setPage] = useState<'podium' | 'trophies' | 'secrets'>('podium');
  const [leaving, setLeaving] = useState(false);
  const winners = final.filter((r) => r.rank === 1);
  const mine = final.find((r) => r.id === view.you)!;
  const { shown, last, done, skip } = useUnveiling(final.length); // un appui n'importe où saute le suspense
  const tab = (id: typeof page, label: string) => <button type="button" role="tab" aria-selected={page === id} onClick={() => { play('tap'); setPage(id); }}>{label}</button>;
  const board = (rows: typeof final) => <ol class="board">{rows.map((r) => <li key={r.id} class={r.id === view.you ? 'me' : ''}><b class="rank">{r.rank}</b><Face id={who(view, r.id)!.avatar} size={48} /><span>{nameOf(view, r.id)}<small>{r.stock ? `${euros(r.stock)} d’invendus, perdus` : 'Tout vendu, rien au frigo'}</small></span><strong>{euros(r.total)}</strong></li>)}</ol>;
  if (!done) {
    return (
      <main class="screen finale counting" onClick={skip}>
        <header class="champion"><p class="kicker">{last ? 'Et la Crevette d’Or revient à…' : 'Voici le classement'}</p><div class="mystery"><Face id="fumee" size={130} /><b>?</b></div></header>
        {board(final.slice(final.length - shown))}
      </main>
    );
  }
  return (
    <main class="screen finale">
      <Confetti />
      <header class="champion">
        <p class="kicker">La Crevette d’Or revient à</p>
        <div class="crown">{winners.slice(0, 3).map((w) => <Face key={w.id} id={who(view, w.id)!.avatar} mood="smug" size={winners.length > 1 ? 110 : 168} />)}</div>
        <h1 class="title">{winners.map((w) => who(view, w.id)!.name).join(' et ')}</h1>
        <strong>{euros(winners[0].total)}</strong>
      </header>
      {mine.rank > 1 && <p class="my-prize"><Emo>{mine.trophy.icon}</Emo><span>Toi : {mine.rank}e, et trophée<b>{mine.trophy.name}</b></span></p>}
      <div class="tabs" role="tablist">{tab('podium', 'Classement')}{tab('trophies', 'Trophées')}{tab('secrets', 'Qui a fait quoi ?')}</div>
      {page === 'podium' && board(final)}
      {page === 'trophies' && <ul class="trophies">{[mine, ...final.filter((r) => r !== mine)].map((r) => <li key={r.id} class={r === mine ? 'me' : ''}><Emo>{r.trophy.icon}</Emo><span><small>{nameOf(view, r.id)}</small><b>{r.trophy.name}</b><i>{r.trophy.why}</i></span><Face id={who(view, r.id)!.avatar} size={46} /></li>)}</ul>}
      {page === 'secrets' && <ul class="secrets">{view.cases.length ? view.cases.map((c) => <li key={c.id} class={c.culprit === view.you || c.victim === view.you ? 'me' : ''}><Face id={who(view, c.culprit)!.avatar} size={44} mood="smug" /><span><b>{who(view, c.culprit)!.name}</b> {TRICKS[c.trick].did}<small>Manche {c.round}, victime : {c.victim === view.you ? 'toi' : who(view, c.victim)!.name}{c.ok ? '' : '. Raté !'}</small></span><Emo>{TRICKS[c.trick].icon}</Emo></li>) : <li>Pas un seul coup bas. Vous êtes sûrs que c’était une réunion de famille ?</li>}</ul>}
      <footer class="dock">{isHost ? <Button big tone="yolk" onPress={() => send({ t: 'replay' })}>Rejouer ensemble</Button> : <p class="patience">L’hôte peut relancer une partie.</p>}<button type="button" class="link" onClick={() => { if (isHost && !leaving) setLeaving(true); else onQuit(); }}>{leaving ? 'Toucher encore : la table ferme pour tout le monde' : 'Quitter la table'}</button></footer>
    </main>
  );
}
