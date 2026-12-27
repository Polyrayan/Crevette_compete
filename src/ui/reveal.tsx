// Les révélations : le moment où la table réagit. Une carte à la fois, au rythme de l'hôte.
import { useEffect, useState } from 'preact/hooks';
import { CONFIG } from '../config';
import { levelWord, pledgeWords, SPECIES_LABEL, TRICKS } from '../content/labels';
import type { RevealStep } from '../engine/types';
import { Creature, Emo, Face } from './art';
import { Button, euros, nameOf, useTable, who } from './kit';
import { stepOf } from '../net/room';
import { buzz, play } from './sound';

export function Reveal() {
  const { view, isHost, send } = useTable();
  const step = view.steps[view.step];
  const [calm, setCalm] = useState(false); // un double appui sauterait une carte pour toute la table
  useEffect(() => { setCalm(false); const timer = setTimeout(() => setCalm(true), 600); return () => clearTimeout(timer); }, [view.step]);
  const hitMe = step.k === 'trick' && step.victim === view.you && step.ok;
  useEffect(() => {
    if (step.k === 'trick') { play('sneaky'); const timer = setTimeout(() => { play(step.ok ? 'ouch' : 'plop'); if (hitMe) buzz([90, 60, 90, 60, 260]); }, 900); return () => clearTimeout(timer); }
    if (step.k === 'pledge') { play('drum'); const timer = setTimeout(() => play(step.kept ? 'coin' : 'ouch'), 1500); return () => clearTimeout(timer); }
    if (step.k === 'market') { play('drum'); const timer = setTimeout(() => play('coin'), 800); return () => clearTimeout(timer); }
    play(step.k === 'tax' ? 'gavel' : 'news');
    return undefined;
  }, [view.step]);
  return (
    <main class={`screen reveal ${step.k} ${hitMe ? 'hit' : ''}`}>
      <div class="pips" aria-hidden="true">{Array.from({ length: view.stepCount }, (_, i) => <i key={i} class={i <= view.step ? 'on' : ''} />)}</div>
      <div class="act-card" key={view.step} aria-live="polite"><Card step={step} /></div>
      {isHost && <footer class="dock"><Button tone="cream" class="soon" disabled={!calm} onPress={() => send({ t: 'skip', step: stepOf(view) })}>Suite ›</Button></footer>}
    </main>
  );
}

export function Card({ step }: { step: RevealStep }) {
  const { view } = useTable();
  if (step.k === 'nosale') return <><p class="kicker">À la criée</p><div class="big-emo"><Emo>🦗</Emo></div><h1 class="title">Personne n’a rien vendu</h1><p class="lead">Le crieur a crié tout seul. Il a trouvé ça reposant.</p></>;
  if (step.k === 'market') {
    const best = CONFIG.market.bySellers[0]; const worst = CONFIG.market.bySellers[3];
    const place = Math.max(0, Math.min(1, (step.factor - worst) / (best - worst)));
    const alone = step.rows.length === 1;
    return (
      <>
        <p class="kicker">À la criée</p>
        <div class="spot"><Creature species={step.species} level={step.level} size={170} /></div>
        <h1 class="title">Les {SPECIES_LABEL[step.species].many}</h1>
        {step.order && <p class="stamp-order">Commande du jour</p>}
        <div class="meter"><i style={{ '--at': `${place * 100}%` }} /><span>Bradé</span><span>Prix fort</span></div>
        <p class="lead">{alone ? 'Un seul vendeur : prix fort !' : `${step.rows.length} vendeurs : ${step.factor >= 1.05 ? 'ça reste intéressant.' : step.factor >= 0.8 ? 'les clients négocient.' : 'c’est la braderie.'}`}</p>
        <ul class={`sales ${step.rows.length > 4 ? 'dense' : ''}`}>{step.rows.map((r, i) => <li key={r.id} class={r.id === view.you ? 'me' : ''} style={{ '--i': i }}><Face id={who(view, r.id)!.avatar} size={40} mood={r.fakeReviews ? 'panic' : 'smug'} /><span>{nameOf(view, r.id)}<small>{r.items.map((x) => `${x.qty} ${levelWord(x.level, step.species, x.qty > 1)}`).join(', ')}{r.pearls ? `, ${r.pearls} perle${r.pearls > 1 ? 's' : ''} !` : ''}{r.fakeReviews ? ', avis catastrophiques' : ''}</small></span><b>+{euros(r.revenue)}</b></li>)}</ul>
      </>
    );
  }
  if (step.k === 'pledge') {
    const speaker = who(view, step.player)!; const mine = speaker.id === view.you;
    const goods = step.sold.map((s) => SPECIES_LABEL[s].many);
    const sold = goods.length ? `mis en vente des ${goods.length > 1 ? `${goods.slice(0, -1).join(', ')} et ${goods.at(-1)}` : goods[0]}` : 'rien mis en vente';
    return (
      <>
        <p class="kicker">La parole donnée</p>
        <div class="spot"><Face id={speaker.avatar} size={150} mood={step.kept ? 'ok' : 'smug'} /></div>
        <h1 class="title">{mine ? 'Tu avais annoncé' : `${speaker.name} avait annoncé`}</h1>
        <p class="lead quote">« Ce soir, {pledgeWords(step.species)}. »</p>
        <p class="lead late">En vrai : {mine ? (goods.length ? 'tu as' : 'tu n’as') : `${speaker.name} ${goods.length ? 'a' : 'n’a'}`} {sold}.</p>
        <p class={`verdict ${step.kept ? 'kept' : 'lied'}`}>{step.kept ? 'Parole tenue' : 'Menti !'}</p>
      </>
    );
  }
  if (step.k === 'trick') {
    const victim = who(view, step.victim)!;
    return (
      <>
        <p class="kicker">Coup bas</p>
        <div class="duel"><div class="shadow"><Face id="fumee" size={120} /><b>?</b></div><div class="weapon"><Emo>{TRICKS[step.trick].icon}</Emo></div><div class={`victim ${step.ok ? 'struck' : ''}`}><Face id={victim.avatar} size={140} mood={step.ok ? 'panic' : 'smug'} /></div></div>
        <h1 class="title">{TRICKS[step.trick].name}</h1>
        <h2>{victim.id === view.you ? 'C’est pour toi !' : `Pour ${victim.name}`}{!step.ok && <em class="miss">Raté !</em>}</h2>
        <p class="lead late">{step.text}</p>
      </>
    );
  }
  if (step.k === 'tax') {
    return (
      <>
        <p class="kicker">L’État passe</p><div class="big-emo"><Emo>🏛️</Emo></div><h1 class="title">{step.title}</h1>
        <ul class={`sales ${step.rows.length > 4 ? 'dense' : ''}`}>{step.rows.map((r, i) => <li key={r.id} class={r.id === view.you ? 'me' : ''} style={{ '--i': i }}><Face id={who(view, r.id)!.avatar} size={40} mood={r.amount ? 'panic' : 'smug'} /><span>{nameOf(view, r.id)}</span><b class="down">{r.amount ? `−${euros(r.amount)}` : 'rien !'}</b></li>)}</ul>
      </>
    );
  }
  return (
    <>
      <p class="kicker">Faits divers</p><h1 class="title">Pendant ce temps, dans la baie…</h1>
      <ul class="fact-list">{step.items.slice(0, 7).map((f, i) => <li key={i} style={{ '--i': i }}>{f.player ? <Face id={who(view, f.player)!.avatar} size={44} mood={f.icon === '✅' ? 'smug' : 'panic'} /> : <Emo>{f.icon}</Emo>}<span>{f.player && <b>{nameOf(view, f.player)}. </b>}{f.text}</span></li>)}</ul>
    </>
  );
}
