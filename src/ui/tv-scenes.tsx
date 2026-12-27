// Ce que la télé montre à chaque étape. Rien à toucher : les choix se font sur les téléphones.
import { useEffect, useState } from 'preact/hooks';
import { CONFIG } from '../config';
import { QUALITIES, QUALITY_LABEL, TRICKS } from '../content/labels';
import { isMystery } from '../content/duels';
import { DECREES } from '../content/votes';
import { VOTE_TITLES } from '../engine/voting';
import type { FinalRow } from '../engine/types';
import { Creature, Emo, Face } from './art';
import { Confetti, useUnveiling } from './finale';
import { euros, nameOf, useTable, who } from './kit';
import { Fridges } from './fridges';
import { linkFor, QrCode } from './lobby';
import { Card } from './reveal';
import { Crier, FinaleFlag, OrderBoard, Rules, taxWords, VoteFlag } from './rounds';
import { play } from './sound';

const PAGE_MS = 12_000;
const SECRETS_PER_PAGE = 8;
const times = (x: number): string => `x ${String(x).replace('.', ',')}`;

export function Scene() {
  const { view } = useTable();
  switch (view.phase) {
    case 'lobby': return <Welcome />;
    case 'setup': return <Waters />;
    case 'plea': case 'vote': case 'decree': return <Ballot />;
    case 'voteResult': return <Verdict />;
    case 'jt': return <Headline />;
    case 'manage': return <Market />;
    case 'reveal': return <Unmask />;
    case 'recap': return <Standings />;
    case 'end': return <Ending />;
  }
}

function Welcome() {
  const { view, code } = useTable();
  const missing = CONFIG.players.min - view.players.length;
  return (
    <main class="tv-scene tv-welcome">
      <section class="tv-invite"><QrCode text={linkFor(code)} /><div><small>Scanne, ou tape le code</small><strong>{code}</strong></div></section>
      <section>
        <h1>À table !</h1>
        <ul class="tv-guests">{view.players.map((p) => <li key={p.id} class={p.connected ? '' : 'gone'}><Face id={p.avatar} size={92} /><span>{p.name}</span></li>)}</ul>
        <p class="tv-call">{missing > 0 ? `Encore ${missing} joueur${missing > 1 ? 's' : ''} pour commencer` : 'L’hôte peut lancer la partie sur son téléphone'}</p>
      </section>
    </main>
  );
}

function Waters() {
  return (
    <main class="tv-scene">
      <h1>Quelle eau pour tes crevettes ?</h1>
      <ul class="tv-waters">{QUALITIES.map((q) => <li key={q} class={`water ${q}`}><Creature species="crevette" tint="rose" mutant={q === 'toxique'} size={130} /><b>{QUALITY_LABEL[q].name}</b><strong>{QUALITY_LABEL[q].pitch}</strong><small>{QUALITY_LABEL[q].detail}</small></li>)}</ul>
      <p class="tv-call">Choisis en secret sur ton téléphone</p>
    </main>
  );
}

function Ballot() {
  const { view } = useTable();
  const vote = view.vote!;
  const { icon, title, ask } = VOTE_TITLES[vote.kind];
  const accused = who(view, vote.accused); const boss = who(view, vote.president);
  if (view.phase === 'plea') {
    return <main class="tv-scene tv-centre"><p class="tv-kicker">Procès</p><Face id={accused!.avatar} mood="panic" size={220} /><h1>{accused!.name} passe en jugement !</h1><p class="tv-lead">On l’accuse {vote.charge}.</p><p class="tv-call">Silence, la défense a la parole</p></main>;
  }
  if (view.phase === 'decree') {
    return (
      <main class="tv-scene">
        <h1><Emo>🎩</Emo> {boss!.name} prend le pouvoir</h1>
        <div class="tv-options">{DECREES.map((d) => <div key={d.id}><Emo>{d.icon}</Emo><b>{d.label}</b><small>{d.sub}</small></div>)}</div>
        <p class="tv-call">C’est le moment de lui faire des compliments</p>
      </main>
    );
  }
  const people = vote.options.some((o) => o.player);
  return (
    <main class="tv-scene">
      <p class="tv-kicker">Vote secret, sur ton téléphone</p>
      <h1><Emo>{icon}</Emo> {title}</h1>
      <p class="tv-lead">{accused ? `On accuse ${accused.name} ${vote.charge}.` : vote.ask ?? ask}</p>
      {people
        ? <ul class="tv-guests">{vote.options.map((o) => <li key={o.id}><Face id={who(view, o.player)?.avatar ?? ''} size={92} /><span>{o.label}</span></li>)}</ul>
        : <div class="tv-options">{vote.options.map((o) => <div key={o.id} class={o.mystery ? 'surprise' : ''}>{vote.kind === 'embargo' ? <Creature species={o.id as 'crevette'} size={100} /> : <Emo>{o.icon}</Emo>}<b>{o.label}</b>{o.sub && <small>{o.sub}</small>}</div>)}</div>}
    </main>
  );
}

function Verdict() {
  const { view } = useTable();
  const { outcome, options } = view.vote!;
  const { tally, winner, mood, player, icon, title, text } = outcome!;
  const max = Math.max(1, ...Object.values(tally));
  const rows = options.filter((o) => tally[o.id]).sort((a, b) => tally[b.id] - tally[a.id]).slice(0, 6);
  return (
    <main class={`tv-scene tv-split tv-verdict ${rows.length ? '' : 'quiet'}`}>
      <section class="tv-centre"><div class="stamp">{player ? <Face id={who(view, player)!.avatar} mood={mood === 'bad' ? 'panic' : 'smug'} size={210} /> : <Emo>{icon}</Emo>}</div><h1>{title}</h1><p class="tv-lead">{text}</p></section>
      {rows.length > 0 && <ul class="tally">{rows.map((o) => <li key={o.id} class={o.id === winner ? 'top' : ''}><span>{o.label}</span><i style={{ '--w': `${(tally[o.id] / max) * 100}%` }} /><b>{tally[o.id]}</b></li>)}</ul>}
    </main>
  );
}

function Headline() {
  const { view } = useTable();
  const event = view.event!;
  return (
    <main class="tv-scene tv-split tv-news" key={event.id}>
      <section>
        <div class="tv-studio"><span class="live">Direct</span><Emo>{event.icon}</Emo><Face id="cocktail" size={150} /><p>JT de la Baie</p></div>
        <OrderBoard view={view} />
        <Crier view={view} />
      </section>
      <section>{isMystery(event) && <p class="envelope"><Emo>🎁</Emo> Dans l’enveloppe mystère</p>}<h1>{event.title}</h1><p class="tv-lead">{event.body}</p><Rules view={view} /><FinaleFlag view={view} /><VoteFlag view={view} /><Taxes /></section>
    </main>
  );
}
const Taxes = () => { const { view } = useTable(); return view.taxDue || view.taxRule.president ? <p class="tv-tax"><Emo>🏛️</Emo> {taxWords(view)}</p> : null; };

/** Le plateau : tout ce qui compte pour choisir, pendant que chacun regarde son téléphone. */
function Market() {
  const { view } = useTable();
  const { bySellers } = CONFIG.market;
  const last = bySellers.length;
  return (
    <main class="tv-scene tv-market">
      <section class="tv-rules"><h2><Emo>{view.event!.icon}</Emo> {view.event!.title}</h2><Rules view={view} /><FinaleFlag view={view} /><VoteFlag view={view} /><Taxes /><p class="tv-tomorrow"><b>{view.round < view.rounds ? 'Demain ?' : 'Attention !'}</b> {view.hint}</p><Crier view={view} /></section>
      <section>
        <OrderBoard view={view} />
        <div class="tv-prices"><h2>Plus de vendeurs, moins cher</h2><ol>{bySellers.map((x, i) => <li key={x} class={x > 1 ? 'good' : i === last - 1 ? 'bad' : ''}><span>{i === 0 ? 'Seul' : i === last - 1 ? `${last} et plus` : `À ${i + 1}`}</span><b>{times(x)}</b></li>)}</ol></div>
        <Fridges view={view} />
      </section>
      <Ranking />
    </main>
  );
}

function Ranking() {
  const { view } = useTable();
  return <section class="tv-ranking"><h2>Les plus riches</h2><ol class={view.players.length > 7 ? 'many' : ''}>{view.podium!.map((id, i) => <li key={id}><b>{i + 1}</b><Face id={who(view, id)!.avatar} size={46} mood={i === 0 ? 'smug' : 'ok'} /><span>{nameOf(view, id)}</span></li>)}</ol></section>;
}

function Unmask() {
  const { view } = useTable();
  const step = view.steps[view.step];
  useEffect(() => {
    play(step.k === 'market' || step.k === 'pledge' ? 'drum' : step.k === 'trick' ? 'sneaky' : step.k === 'tax' ? 'gavel' : 'news');
    if (step.k === 'pledge') { const stamp = setTimeout(() => play(step.kept ? 'coin' : 'ouch'), 1500); return () => clearTimeout(stamp); }
    if (step.k !== 'market' && step.k !== 'trick') return undefined;
    const timer = setTimeout(() => play(step.k === 'market' ? 'coin' : step.ok ? 'ouch' : 'plop'), 900);
    return () => clearTimeout(timer);
  }, [view.step]);
  return (
    <main class={`tv-scene tv-reveal reveal ${step.k}`}>
      <div class="pips" aria-hidden="true">{Array.from({ length: view.stepCount }, (_, i) => <i key={i} class={i <= view.step ? 'on' : ''} />)}</div>
      <div class="act-card" key={view.step} aria-live="polite"><Card step={step} /></div>
    </main>
  );
}

function Standings() {
  const { view } = useTable();
  const solved = view.cases.filter((c) => c.solved);
  return (
    <main class="tv-scene tv-split">
      <section>
        <h1>Fin de la manche {view.round}</h1>
        <p class="tv-lead">Tes comptes, et tes enquêtes, sont sur ton téléphone.</p>
        {solved.map((c) => <p class="scoop" key={c.id}><Emo>🔍</Emo> {TRICKS[c.trick].name} chez {nameOf(view, c.victim)} : c’était <b>{nameOf(view, c.culprit)}</b> !</p>)}
        <OrderBoard view={{ ...view, effects: [] }} />
        {view.round < view.rounds && <Fridges view={view} empty />}
      </section>
      {view.podium ? <Ranking /> : <section class="tv-centre"><div class="mystery"><Face id="fumee" size={220} /><b>?</b></div><h1>Qui a gagné ? Suspense…</h1></section>}
    </main>
  );
}

function Ending() {
  const { view } = useTable();
  const final = view.final!;
  const { shown, last, done } = useUnveiling(final.length);
  const pages = 1 + Math.ceil(view.cases.length / SECRETS_PER_PAGE);
  const [page, setPage] = useState(0);
  // Personne n'a de souris : le palmarès et les coupables défilent tout seuls.
  useEffect(() => { if (!done) return undefined; const timer = setInterval(() => setPage((n) => (n + 1) % pages), PAGE_MS); return () => clearInterval(timer); }, [done, pages]);
  if (!done) {
    return (
      <main class="tv-scene tv-split tv-ending">
        <section class="tv-centre"><div class="mystery"><Face id="fumee" size={240} /><b>?</b></div><h1>{last ? 'Et la Crevette d’Or revient à…' : 'Voici le classement'}</h1></section>
        <Palmares rows={final.slice(final.length - shown)} />
      </main>
    );
  }
  const winners = final.filter((r) => r.rank === 1);
  const secrets = view.cases.slice((page - 1) * SECRETS_PER_PAGE, page * SECRETS_PER_PAGE);
  return (
    <main class="tv-scene tv-split tv-ending">
      <Confetti />
      <section class="tv-centre"><p class="tv-kicker">La Crevette d’Or revient à</p><div class="crown">{winners.slice(0, 3).map((w) => <Face key={w.id} id={who(view, w.id)!.avatar} mood="smug" size={winners.length > 1 ? 150 : 250} />)}</div><h1>{winners.map((w) => nameOf(view, w.id)).join(' et ')}</h1><strong>{euros(winners[0].total)}</strong></section>
      {page === 0 ? <Palmares rows={final} /> : (
        <section key={page}><h2>Qui a fait quoi ?</h2><ul class="secrets">{secrets.map((c) => <li key={c.id}><Face id={who(view, c.culprit)!.avatar} size={44} mood="smug" /><span><b>{nameOf(view, c.culprit)}</b> {TRICKS[c.trick].did}<small>Manche {c.round}, victime : {nameOf(view, c.victim)}{c.ok ? '' : '. Raté !'}</small></span><Emo>{TRICKS[c.trick].icon}</Emo></li>)}</ul></section>
      )}
    </main>
  );
}
function Palmares({ rows }: { rows: FinalRow[] }) {
  const { view } = useTable();
  return <ol class={`board ${view.players.length > 6 ? 'many' : ''}`}>{rows.map((r) => <li key={r.id}><b class="rank">{r.rank}</b><Face id={who(view, r.id)!.avatar} size={46} /><span>{nameOf(view, r.id)}<small><Emo>{r.trophy.icon}</Emo> {r.trophy.name}</small></span><strong>{euros(r.total)}</strong></li>)}</ol>;
}
