// Écrans d'une manche en dehors de la gestion : choix de l'eau, JT, votes, bilan.
import { CONFIG } from '../config';
import { capital, count, describe, pledgeWords, productName, QUALITIES, QUALITY_LABEL, SPECIES, SPECIES_LABEL, total, TRICKS } from '../content/labels';
import { isMystery } from '../content/duels';
import { DECREES } from '../content/votes';
import { orderOf, wealth } from '../engine/core';
import { VOTE_TITLES } from '../engine/voting';
import type { View } from '../engine/types';
import { Creature, Emo, Face } from './art';
import { play } from './sound';
import { Button, Choice, euros, nameOf, ReadyBar, Seat, useTable, Waiting, who } from './kit';
import { Fridges } from './fridges';
import { actionLabel } from './manage';

/** Les règles spéciales de la manche, en distinguant ce que la table a voté de ce que le JT annonce. */
export function Rules({ view }: { view: View }) {
  const fromNews = (view.event?.effects ?? []).map((e) => JSON.stringify(e));
  const special = view.effects.filter((e) => e.k !== 'order'); // la commande du jour a sa propre affiche
  return <ul class="rules">{special.length ? special.map((e, i) => <li key={i}>{!fromNews.includes(JSON.stringify(e)) && <em>Voté</em>}{describe(e)}</li>) : <li>Rien de spécial cette manche</li>}</ul>;
}
/** L'ardoise des clients : ce qu'ils s'arrachent aujourd'hui, et ce qu'ils voudront demain. */
export function OrderBoard({ view, small = false }: { view: View; small?: boolean }) {
  const today = orderOf(view.effects);
  if (!today && !view.nextOrder) return null;
  const times = `x ${CONFIG.order.factor}`;
  return (
    <div class={`order ${small ? 'small' : ''}`}>
      {today && <p class="today"><Creature species={today} level={1} size={small ? 34 : 46} /><span><small>{small ? 'Commande' : 'Commande du jour'}</small><b>{capital(SPECIES_LABEL[today].many)} <em>{times}</em></b>{!small && <small>sauf le luxe</small>}</span></p>}
      {view.nextOrder && <p class="tomorrow"><Creature species={view.nextOrder} level={0} size={small || today ? 30 : 42} /><span><small>{today ? 'Demain' : 'Commande de demain'}</small><b>{capital(SPECIES_LABEL[view.nextOrder].many)}</b></span></p>}
    </div>
  );
}
/** La parole tourne : une annonce publique par manche, que rien n'oblige à respecter. */
export function Crier({ view }: { view: View }) {
  const crier = who(view, view.crier);
  if (!crier) return null;
  const mine = crier.id === view.you;
  if (view.pledge) return <p class={`crier said ${mine ? 'mine' : ''}`}><Face id={crier.avatar} mood="smug" size={46} /><span><b>{mine ? 'Tu as annoncé' : `${crier.name} annonce`}</b>« Ce soir, {pledgeWords(view.pledge.species)}. »{mine ? ' On verra si tu tiens parole.' : ' C’est peut-être vrai.'}</span></p>;
  if (view.phase !== 'jt') return null; // personne n'a parlé à temps
  return <p class={`crier ${mine ? 'mine' : ''}`}><Face id={crier.avatar} mood="smug" size={46} /><span><b>{mine ? 'À toi la parole !' : `La parole est à ${crier.name}`}</b>{mine ? 'Choisis ton annonce ci-dessous et dis-la à voix haute. Tu as le droit de mentir.' : 'Son annonce arrive. Elle sera vérifiée à la fin de la manche.'}</span></p>;
}
/** Le crieur choisit ce qu'il annonce à la table. Vrai ou faux : la révélation tranchera. */
function Announce() {
  const { view, send } = useTable();
  const open = SPECIES.filter((s) => CONFIG.species[s].fromRound <= view.round);
  return (
    <footer class="dock announce">
      <p class="patience">Ton annonce à la table. Tu as le droit de mentir !</p>
      <div class="pledges">
        {open.map((s) => <button type="button" key={s} onClick={() => { play('plop'); send({ t: 'announce', species: s }); }}><Creature species={s} size={40} /><span>Je vends des {SPECIES_LABEL[s].many}</span></button>)}
        <button type="button" onClick={() => { play('plop'); send({ t: 'announce', species: null }); }}><Emo>🤐</Emo><span>Je ne vends rien</span></button>
      </div>
    </footer>
  );
}
const top = `${Math.round(CONFIG.tax.max * 100)} %`;
const names = (list: string[]): string => (list.length > 1 ? `${list.slice(0, -1).join(', ')} et ${list.at(-1)}` : list[0] ?? '');
/** La grande finale : prix gonflés pour tous, et encore plus pour la moitié la moins riche. */
export function FinaleFlag({ view }: { view: View }) {
  if (!view.underdogs.length) return null;
  const { price, underdog } = CONFIG.finale;
  const lucky = view.underdogs.includes(view.you);
  return (
    <p class="finale-flag"><Emo>🎆</Emo><span>
      <b>Grande finale : tous les prix x {price} !</b>
      {lucky ? `Coup de pouce à la seconde moitié du classement : pour toi, c’est x ${price * underdog} ce soir.` : `Coup de pouce à la seconde moitié du classement : x ${price * underdog} pour ${names(view.underdogs.map((id) => who(view, id)?.name ?? '?'))}.`}
      {' '}L’invendu sera perdu.
    </span></p>
  );
}
/** Annoncé dès le JT : après les choix secrets, la table votera, et cela peut tout changer. */
export function VoteFlag({ view }: { view: View }) {
  if (!view.voteSoon) return null;
  const { icon, soon } = VOTE_TITLES[view.voteSoon];
  return <p class="vote-flag"><Emo>{icon}</Emo><span><b>Coup de théâtre après vos choix</b>{soon}</span></p>;
}
/** L'impôt du soir en une phrase. Il ne touche que les ventes du jour. */
export const taxWords = ({ taxRule }: Pick<View, 'taxRule'>): string => ({
  normal: `Impôts sur les ventes du soir : ${top} pour le premier du classement, de moins en moins ensuite, rien pour le dernier.`,
  heavy: `Décret : impôts renforcés sur les ventes du soir, jusqu’à ${Math.round(CONFIG.tax.max * CONFIG.votes.president.heavy * 100)} % pour le premier du classement.`,
  flat: 'Décret : 10 % sur toutes les ventes du soir.',
  none: 'Décret : aucun impôt ce soir !',
})[taxRule.kind];
export const TaxFlag = ({ view }: { view: View }) => (view.taxDue || view.taxRule.president ? <p class="tax-flag"><Emo>🏛️</Emo> {taxWords(view)}</p> : null);

export function Setup() {
  const { view, send } = useTable();
  const chosen = who(view, view.you)?.answered ? view.me.basins[0].quality : null;
  return (
    <main class="screen setup">
      <h1 class="title">Quelle eau pour tes crevettes ?</h1>
      <p class="lead">Tu démarres avec {total(view.me.basins[0].live)} crevettes et {euros(view.me.cash)}. Tu pourras changer d’eau plus tard.</p>
      <div class="waters">
        {QUALITIES.map((q) => (
          <button type="button" key={q} class={`water ${q}`} aria-pressed={chosen === q} onClick={() => send({ t: 'water', quality: q })}>
            <Creature species="crevette" tint="rose" mutant={q === 'toxique'} size={92} />
            <span><b>{QUALITY_LABEL[q].name}</b><strong>{QUALITY_LABEL[q].pitch}</strong><small>{QUALITY_LABEL[q].detail}</small></span>
          </button>
        ))}
      </div>
      <footer class="dock">{chosen ? <Waiting /> : <p class="patience">Touche l’eau de ton choix.</p>}</footer>
    </main>
  );
}

export function News() {
  const { view } = useTable();
  const event = view.event!;
  return (
    <main class="screen news" key={event.id}>
      <div class="tv">
        <div class="tv-set">
          <span class="live">Direct</span>
          <div class="tv-icon"><Emo>{event.icon}</Emo></div>
          <div class="anchor"><Face id="cocktail" mood="ok" size={104} /></div>
          <div class="tv-band"><b>JT de la Baie</b><span>Manche {view.round} sur {view.rounds}</span></div>
        </div>
      </div>
      <article class="headline">
        {isMystery(event) && <p class="envelope"><Emo>🎁</Emo> Dans l’enveloppe mystère</p>}
        <h1>{event.title}</h1>
        <p>{event.body}</p>
        <Rules view={view} />
        <FinaleFlag view={view} />
        <VoteFlag view={view} />
        <OrderBoard view={view} />
        <TaxFlag view={view} />
        <Crier view={view} />
        <p class="hint"><b>{view.round < view.rounds ? 'Demain ?' : 'Attention !'}</b> {view.hint}</p>
      </article>
      {view.crier === view.you && !view.pledge && !who(view, view.you)?.answered ? <Announce /> : <ReadyBar />}
    </main>
  );
}

export function Voting() {
  const { view, send } = useTable();
  const vote = view.vote!;
  const { icon, title, ask } = VOTE_TITLES[vote.kind];
  const accused = who(view, vote.accused);
  const mine = vote.accused === view.you;
  const boss = who(view, vote.president);

  if (view.phase === 'plea') {
    return (
      <main class="screen ballot plea">
        <h1 class="title"><Emo>⚖️</Emo> Procès</h1>
        <div class="dockbox"><Face id={accused!.avatar} mood="panic" size={170} /></div>
        <h2>{mine ? 'Tu passes en jugement !' : `${accused!.name} passe en jugement !`}</h2>
        <p class="charge">On {mine ? 't’' : 'l’'}accuse {vote.charge}.</p>
        {mine ? <p class="shout">Défends-toi à voix haute, avant la fin du chrono !</p> : <p class="shout">Silence, la défense a la parole.</p>}
        {mine ? <footer class="dock"><Button big tone="yolk" onPress={() => send({ t: 'ready' })}>J’ai fini de plaider</Button></footer> : null}
      </main>
    );
  }
  if (view.phase === 'decree') {
    return (
      <main class="screen ballot">
        <h1 class="title"><Emo>🎩</Emo> {boss!.id === view.you ? 'À toi le pouvoir !' : `${boss!.name} réfléchit…`}</h1>
        <div class="dockbox crowned"><Face id={boss!.avatar} mood="smug" size={150} /></div>
        {boss!.id === view.you
          ? <><p class="lead">Quels impôts sur les ventes de cette manche ?</p><div class="choices">{DECREES.map((d) => <Choice key={d.id} art={<Emo>{d.icon}</Emo>} title={d.label} sub={d.sub} onPress={() => send({ t: 'decree', choice: d.id })} />)}</div></>
          : <p class="shout">C’est le moment de lui faire des compliments.</p>}
      </main>
    );
  }
  if (view.phase === 'voteResult') {
    const outcome = vote.outcome!;
    const max = Math.max(1, ...Object.values(outcome.tally));
    return (
      <main class={`screen ballot result ${outcome.mood}`}>
        <div class="stamp">{outcome.player ? <Face id={who(view, outcome.player)!.avatar} mood={outcome.mood === 'bad' ? 'panic' : 'smug'} size={150} /> : <Emo>{outcome.icon}</Emo>}</div>
        <h1 class="title">{outcome.title}</h1>
        <p class="lead">{outcome.text}</p>
        <ul class="tally">
          {vote.options.filter((o) => outcome.tally[o.id]).sort((a, b) => outcome.tally[b.id] - outcome.tally[a.id]).slice(0, 5).map((o) => (
            <li key={o.id} class={o.id === outcome.winner ? 'top' : ''}><span>{o.label}</span><i style={{ '--w': `${(outcome.tally[o.id] / max) * 100}%` }} /><b>{outcome.tally[o.id]}</b></li>
          ))}
        </ul>
        <ReadyBar label="Voir les dégâts !" />
      </main>
    );
  }
  const people = vote.options.some((o) => o.player);
  return (
    <main class="screen ballot">
      <p class="kicker">Les jeux sont faits · Vote secret</p>
      <h1 class="title"><Emo>{icon}</Emo> {title}</h1>
      <p class="lead">{vote.kind === 'trial' ? `On ${mine ? 't’accuse' : `accuse ${accused!.name}`} ${vote.charge}.` : vote.ask ?? ask}</p>
      {mine ? <p class="shout">La table délibère. Prends un air digne.</p> : people ? (
        <div class={`faces ${vote.options.length > 10 ? 'many' : ''}`}>
          {vote.options.filter((o) => o.player !== view.you).map((o) => <button type="button" key={o.id} aria-pressed={view.myVote === o.id} onClick={() => send({ t: 'vote', option: o.id })}><Seat player={who(view, o.player)!} size={70} mood={view.myVote === o.id ? 'panic' : 'ok'} /></button>)}
        </div>
      ) : (
        <div class="choices tall">{vote.options.map((o) => <Choice key={o.id} art={vote.kind === 'embargo' ? <Creature species={o.id as keyof typeof SPECIES_LABEL} size={64} /> : <Emo>{o.icon}</Emo>} title={o.label} sub={o.sub} tone={o.mystery ? 'surprise' : ''} active={view.myVote === o.id} onPress={() => send({ t: 'vote', option: o.id })} />)}</div>
      )}
      <footer class="dock"><Waiting /></footer>
    </main>
  );
}

/** Ce que les jumelles ont vu. Reste consultable pendant la manche suivante. */
export function Dossier({ view }: { view: View }) {
  const intel = view.me.intel!;
  return (
    <>
      <h2>Dossier secret : {who(view, intel.target)!.name}</h2>
      <p><b>{euros(intel.cash)}</b> en caisse.</p>
      <ul>
        {intel.basins.map((b) => <li key={b.species}><Creature species={b.species} size={34} mutant={b.quality === 'toxique'} /> {count(total(b.live), b.species)}, en {QUALITY_LABEL[b.quality].name.toLowerCase()}</li>)}
        {intel.fridge.map((l, i) => <li key={i}><Creature species={l.species} level={l.level} size={34} /> {total(l.counts)} {productName(l.species, l.level, total(l.counts))}, en réserve</li>)}
      </ul>
      <p>Ses choix : {intel.actions.map((a) => actionLabel(a, view).title).join(' puis ')}.</p>
    </>
  );
}

export function Recap() {
  const { view, send } = useTable();
  const { me } = view;
  const mine = view.cases.filter((c) => c.victim === view.you && c.round === view.round);
  const solved = view.cases.filter((c) => c.solved && c.victim !== view.you);
  const rank = view.podium!.indexOf(view.you) + 1;
  const last = view.round >= view.rounds;
  const gain = me.notes.reduce((sum, n) => sum + (n.delta ?? 0), 0);
  return (
    <main class="screen recap">
      <div class="purse"><small>Ta caisse</small><strong>{euros(me.cash)}</strong><em class={gain < 0 ? 'down' : 'up'}>{euros(me.cash - gain)} avant, {gain < 0 ? '−' : '+'}{euros(Math.abs(gain))} cette manche</em><span>{last ? 'Le classement ? Suspense…' : `${rank === 1 ? 'En tête' : `${rank}e`} avec ${euros(wealth(me))}, stock estimé compris`}</span></div>
      {view.round === view.rounds - 1 && <p class="scoop"><Emo>⏳</Emo> Demain, grande finale : tous les prix x {CONFIG.finale.price}, et x {CONFIG.finale.price * CONFIG.finale.underdog} pour la seconde moitié du classement. Deux actions, puis tout ce qui n’est pas vendu est <b>perdu</b>.</p>}
      {solved.map((c) => <p class="scoop" key={c.id}><Emo>🔍</Emo> Enquête bouclée : {TRICKS[c.trick].name.toLowerCase()} chez {who(view, c.victim)!.name}, c’était <b>{nameOf(view, c.culprit)}</b> !</p>)}
      <section class="card">
        <h2>Ta manche</h2>
        <ul class="notes">{me.notes.map((n, i) => <li key={i} class={n.bad ? 'bad' : ''}><Emo>{n.icon}</Emo><span>{n.text}</span>{n.delta ? <b class={n.delta > 0 ? 'up' : 'down'}>{n.delta > 0 ? '+' : '−'}{euros(Math.abs(n.delta))}</b> : null}</li>)}</ul>
      </section>
      {mine.length > 0 && (
        <section class="card probe">
          <h2>Qui t’a fait ça ?</h2>
          {mine.map((c) => (
            <div class="case" key={c.id}>
              <Emo>{TRICKS[c.trick].icon}</Emo><b>{TRICKS[c.trick].name}</b>
              {c.culprit ? <span class="culprit"><Face id={who(view, c.culprit)!.avatar} mood="smug" size={44} /> C’était {nameOf(view, c.culprit)} !</span>
                : <Button tone="plum" disabled={me.cash < CONFIG.investigation} onPress={() => send({ t: 'investigate', caseId: c.id })}>{me.cash < CONFIG.investigation ? 'Pas assez pour enquêter' : `Enquêter · ${CONFIG.investigation} €`}</Button>}
            </div>
          ))}
        </section>
      )}
      {me.intel && !last && <section class="card intel"><Dossier view={view} /><p>À relire pendant tes prochains choix.</p></section>}
      {!last && <OrderBoard view={{ ...view, effects: [] }} />}
      {!last && <Fridges view={view} empty />}
      {!last && <section class="card podium"><h2>Classement, stock estimé compris</h2><ol>{view.podium!.map((id) => <li key={id}><Seat player={who(view, id)!} size={46} me={id === view.you} /></li>)}</ol></section>}
      <ReadyBar tone="coral" label={view.round < view.rounds ? 'Manche suivante' : 'Voir le classement'} />
    </main>
  );
}
