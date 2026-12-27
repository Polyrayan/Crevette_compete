// L'écran principal : le bassin vivant, et deux choix secrets.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { CONFIG } from '../config';
import { COLOR_LABEL, count, LEVEL_NAME, levelWord, pledgeWords, productName, QUALITIES, QUALITY_LABEL, SPECIES, SPECIES_LABEL, total, TRICKS } from '../content/labels';
import { FORMS } from '../content/votes';
import { project, readAction } from '../engine/actions';
import { basePrice, birthFactor, cookable, finaleFactor, isBanned, lotSize, moodFactor, productsOf, orderOf, settlers, trickCost, marketFactor } from '../engine/core';
import type { Action, Counts, Player, Product, Quality, Species, Tint, Trick, View } from '../engine/types';
import { Creature, Emo, Icon } from './art';
import { Button, Choice, euros, Seat, Sheet, useTable, Waiting, who } from './kit';
import { Fridges, RivalStock } from './fridges';
import { Crier, Dossier, FinaleFlag, OrderBoard, Rules, TaxFlag, VoteFlag } from './rounds';
import { VOTE_TITLES } from '../engine/voting';
import { play } from './sound';
import { Tank } from './tank';

type Menu = 'raise' | 'build' | 'cook' | 'sell' | 'trick';
const MENU: { id: Menu; label: string; hint: string }[] = [
  { id: 'raise', label: 'Élever', hint: 'Des bébés !' },
  { id: 'sell', label: 'Vendre', hint: 'Des sous !' },
  { id: 'cook', label: 'Cuisiner', hint: 'Valeur x 3' },
  { id: 'build', label: 'Agrandir', hint: 'Place, espèces' },
  { id: 'trick', label: 'Coup bas', hint: 'Anonyme' },
];

export function actionLabel(action: Action, view: View): { icon: Menu; title: string } {
  switch (action.k) {
    case 'raise': return { icon: 'raise', title: `Élever des ${SPECIES_LABEL[action.species].many}` };
    case 'space': return { icon: 'build', title: `Plus de place (${SPECIES_LABEL[action.species].many})` };
    case 'water': return { icon: 'build', title: `Passer en ${QUALITY_LABEL[action.quality].name.toLowerCase()}` };
    case 'unlock': return { icon: 'build', title: `Accueillir des ${SPECIES_LABEL[action.species].many}` };
    case 'transform': return { icon: 'cook', title: `Cuisiner des ${SPECIES_LABEL[action.species].many}` };
    case 'sell': return { icon: 'sell', title: `Vendre ${count(total(action.counts), action.species)}` };
    case 'trick': return { icon: 'trick', title: `${TRICKS[action.trick].name} → ${who(view, action.target)?.name ?? '?'}` };
  }
}

/** Plus une seule pièce de ce lot n'a le droit d'être vendue. */
const allBanned = (view: View, { counts, ...product }: Product & { counts: Counts }): boolean => (Object.keys(counts) as Tint[]).every((tint) => isBanned(view.effects, { ...product, tint }));
/** Mon taux d'impôt ce soir : il suit le classement affiché, connu avant de vendre. */
function taxTip(view: View): string {
  if (view.taxRule.kind === 'flat') return 'Impôts : 10 % de cette vente.';
  const rank = Math.max(0, view.podium?.indexOf(view.you) ?? 0);
  const rate = Math.round(CONFIG.tax.max * (1 - rank / Math.max(1, view.players.length - 1)) * (view.taxRule.kind === 'heavy' ? CONFIG.votes.president.heavy : 1) * 100);
  return rate ? `Impôts : ${rate} % de cette vente, car tu es ${rank + 1}${rank ? 'e' : 'er'} au classement.` : 'Impôts : rien pour toi ce soir, tu es dernier au classement.';
}
/** Ce que la grande finale ajoute à mes prix. */
const boostOf = (view: View): number => finaleFactor(view, view.you);
const sameChoices = (a: Action[], b: Action[]): boolean => JSON.stringify(a.map(readAction)) === JSON.stringify(b.map(readAction));

export function Manage() {
  const { view, send, refusals } = useTable();
  const [picks, setPicks] = useState<Action[]>(view.plan ?? []);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [pond, setPond] = useState(0);
  const [news, setNews] = useState(false);
  const [dossier, setDossier] = useState(false);
  const last = view.round >= view.rounds;
  const full = picks.length >= CONFIG.game.actionsPerRound;
  // Un message a pu se perdre pendant une coupure : tant que l'arbitre n'a pas la même chose que l'écran, on renvoie.
  useEffect(() => { if (!sameChoices(picks, view.plan ?? [])) send({ t: 'plan', plan: picks.length ? picks : null }); }, [view]);
  useEffect(() => { if (refusals) setPicks(view.plan ?? []); }, [refusals]);
  // Le bassin montre déjà l'effet des choix en cours.
  const player = useMemo(() => { try { return project(view.me, picks, view); } catch { return view.me; } }, [view.me, picks]);
  const basin = player.basins[Math.min(pond, player.basins.length - 1)];

  const choose = (action: Action) => {
    const next = [...picks, action];
    setPicks(next); setMenu(null); play('plop');
    send({ t: 'plan', plan: next });
  };
  const undo = (index: number) => {
    // L'autre choix reste, sauf s'il dépendait de celui qu'on retire.
    const rest = picks.filter((_, i) => i !== index);
    const next = (() => { try { project(view.me, rest, view); return rest; } catch { return []; } })();
    setPicks(next); play('tap'); send({ t: 'plan', plan: next.length ? next : null });
  };
  const open = (id: Menu) => {
    if (id === 'raise' && player.basins.length === 1) return choose({ k: 'raise', species: player.basins[0].species });
    play('tap'); setMenu(id);
  };
  const noTricks = view.effects.some((e) => e.k === 'noTricks');
  const useless: Record<Menu, string | null> = {
    raise: player.basins.every((b) => total(b.live) >= b.capacity) ? 'Bassin plein' : null,
    sell: !productsOf(player).length ? 'Rien à vendre' : productsOf(player).every((p) => allBanned(view, p)) ? 'Interdit ce tour' : null,
    cook: productsOf(player).some((p) => p.level < 2) ? null : 'Rien à cuisiner',
    build: last ? 'Trop tard' : null,
    trick: noTricks ? 'Interdit ce tour' : null,
  };

  return (
    <main class={`screen manage ${basin.quality}`}>
      <Tank basin={basin} top={0.24} bottom={0.93} />
      <div class="manage-top">
        <button type="button" class="ribbon" onClick={() => setNews(true)}><Emo>{view.event!.icon}</Emo><span>{view.event!.title}</span><i>i</i></button>
        <OrderBoard view={view} small />
        {(view.me.intel || view.me.badReviews || last || view.pledge || view.voteSoon) && (
          <div class="tabs-top">
            {view.me.intel && <button type="button" onClick={() => setDossier(true)}><Emo>🕵️</Emo> Dossier {who(view, view.me.intel.target)?.name}</button>}
            {view.me.badReviews && <span><Emo>⭐</Emo> Faux avis : ventes à moitié prix</span>}
            {view.pledge && <span class="said"><Emo>📣</Emo> {view.pledge.id === view.you ? 'Toi' : who(view, view.pledge.id)?.name} : « {pledgeWords(view.pledge.species)} »</span>}
            {view.voteSoon && <span class="soon"><Emo>🗳️</Emo> Après tes choix : {VOTE_TITLES[view.voteSoon].title.toLowerCase()}</span>}
            {last && <span><Emo>⏳</Emo> Dernière manche : l’invendu est perdu</span>}
            {view.underdogs.includes(view.you) && <span class="said"><Emo>🚀</Emo> Coup de pouce : tes prix x {CONFIG.finale.price * CONFIG.finale.underdog}</span>}
          </div>
        )}
        {player.basins.length > 1 && (
          <div class="ponds" role="tablist" aria-label="Mes bassins">
            {player.basins.map((b, i) => <button type="button" role="tab" key={b.species} aria-selected={b === basin} aria-label={SPECIES_LABEL[b.species].many} onClick={() => { play('tap'); setPond(i); }}><Creature species={b.species} size={42} mutant={b.quality === 'toxique'} /><b>{total(b.live)}</b></button>)}
          </div>
        )}
      </div>
      <div class="gauge" role="img" aria-label={`${total(basin.live)} ${SPECIES_LABEL[basin.species].many} pour ${basin.capacity} places`}>
        <b>{total(basin.live)}<small>/{basin.capacity}</small></b><span>{SPECIES_LABEL[basin.species].many}</span><i><u style={{ width: `${Math.min(100, (total(basin.live) / basin.capacity) * 100)}%` }} /></i><em class={basin.quality}>{QUALITY_LABEL[basin.quality].icon} {QUALITY_LABEL[basin.quality].name}</em>
      </div>
      {player.fridge.length > 0 && (
        <div class="shelf" aria-label="Réserve">{player.fridge.map((l) => <span key={`${l.species}${l.quality}${l.level}`}><Creature species={l.species} level={l.level} mutant={l.quality === 'toxique'} size={50} /><b>{total(l.counts)}</b><small>{LEVEL_NAME[l.level]}{l.quality !== 'normal' ? ` ${QUALITY_LABEL[l.quality].name.toLowerCase()}` : ''}</small></span>)}</div>
      )}
      <section class="panel">
        <div class="slots">
          {[0, 1].map((i) => {
            const pick = picks[i];
            if (!pick) return <div key={i} class={`slot empty ${i === picks.length ? 'next' : ''}`}><b>{i + 1}</b><span>{i === picks.length ? (i ? 'Et ensuite ?' : 'Ton 1er choix') : 'Ton 2e choix'}</span></div>;
            const { icon, title } = actionLabel(pick, view);
            return <button type="button" key={i} class={`slot full ${icon}`} onClick={() => undo(i)} aria-label={`Annuler : ${title}`}><Icon name={icon} size={34} /><span>{title}</span><i>×</i></button>;
          })}
        </div>
        {player.cash !== view.me.cash && <p class="spent">Il te restera {euros(player.cash)}</p>}
        {full ? <Waiting /> : (
          <div class="actions">
            {MENU.map(({ id, label, hint }) => <button type="button" key={id} class={`act ${id} ${useless[id] ? 'dull' : ''}`} disabled={id !== 'raise' && Boolean(useless[id])} onClick={() => open(id)}><Icon name={id} size={id === 'raise' || id === 'sell' ? 48 : 40} /><b>{label}</b><small>{useless[id] ?? hint}</small></button>)}
          </div>
        )}
      </section>
      {dossier && <Sheet title="Tes jumelles ont vu" onClose={() => setDossier(false)}><div class="intel-sheet"><Dossier view={view} /></div></Sheet>}
      {menu && <ActionSheet menu={menu} player={player} raised={picks.flatMap((a) => (a.k === 'raise' ? [a.species] : []))} onPick={choose} onClose={() => setMenu(null)} />}
      {news && <Sheet title="Les infos de la manche" onClose={() => setNews(false)}><p class="lead">{view.event!.body}</p><Rules view={view} /><FinaleFlag view={view} /><VoteFlag view={view} /><OrderBoard view={view} /><Fridges view={view} /><TaxFlag view={view} /><Crier view={view} /><p class="hint"><b>Demain ?</b> {view.hint}</p></Sheet>}
      {view.me.aid !== null && <AidForm index={view.me.aid} />}
    </main>
  );
}

interface SheetProps { player: Player; /** Espèces déjà mises à élever : leurs bébés s'ajouteront. */ raised: Species[]; onPick: (action: Action) => void; onClose: () => void }
function ActionSheet({ menu, ...props }: SheetProps & { menu: Menu }) {
  if (menu === 'raise') return <RaiseSheet {...props} />;
  if (menu === 'build') return <BuildSheet {...props} />;
  if (menu === 'cook') return <CookSheet {...props} />;
  if (menu === 'sell') return <SellSheet {...props} />;
  return <TrickSheet {...props} />;
}

function RaiseSheet({ player, onPick, onClose }: SheetProps) {
  const { view } = useTable();
  return (
    <Sheet title="Élever" onClose={onClose}>
      <div class="choices">
        {player.basins.map((b) => {
          const alive = total(b.live);
          const mean = Math.max(alive, 2) * CONFIG.species[b.species].birth * CONFIG.quality[b.quality].birth * birthFactor(view.effects, b);
          const room = b.capacity - alive;
          const [low, high] = [1 - CONFIG.birthSpread, 1 + CONFIG.birthSpread].map((x) => Math.min(room, Math.max(CONFIG.minBirths, Math.round(mean * x))));
          return <Choice key={b.species} art={<Creature species={b.species} size={64} mutant={b.quality === 'toxique'} />} title={`Des bébés ${SPECIES_LABEL[b.species].many}`} sub={room <= 0 ? 'Bassin plein !' : low === high ? `Environ ${low} naissance${low > 1 ? 's' : ''}` : `Entre ${low} et ${high} naissances`} price={`${alive}/${b.capacity}`} onPress={() => onPick({ k: 'raise', species: b.species })} />;
        })}
      </div>
    </Sheet>
  );
}

function BuildSheet({ player, onPick, onClose }: SheetProps) {
  const { view } = useTable();
  const [fresh, setFresh] = useState<Species | null>(null);
  const { spaceCost, spaceStep, qualityCost } = CONFIG.expand;
  if (fresh) {
    return (
      <Sheet title={`Quelle eau pour les ${SPECIES_LABEL[fresh].many} ?`} onClose={onClose} back={() => setFresh(null)}>
        <div class="choices">{QUALITIES.map((q) => <Choice key={q} tone={q} art={<Creature species={fresh} size={64} mutant={q === 'toxique'} />} title={QUALITY_LABEL[q].name} sub={`${count(settlers(fresh, q), fresh)} pour commencer. ${QUALITY_LABEL[q].pitch}.`} onPress={() => onPick({ k: 'unlock', species: fresh, quality: q })} />)}</div>
      </Sheet>
    );
  }
  const locked = SPECIES.filter((s) => !player.basins.some((b) => b.species === s));
  const roomForMore = player.basins.length < CONFIG.game.maxSpecies;
  return (
    <Sheet title="Agrandir" onClose={onClose}>
      {roomForMore && <><h3>Une nouvelle espèce</h3><div class="choices">
        {locked.map((s) => {
          const { cost, fromRound, price } = CONFIG.species[s];
          const late = view.round < fromRound;
          return <Choice key={s} art={<Creature species={s} size={64} />} title={SPECIES_LABEL[s].many} sub={late ? `Arrive à la manche ${fromRound}` : `${price} € pièce${s === 'huitre' ? ', avec parfois une perle' : ''}`} price={euros(cost)} disabled={late || player.cash < cost} onPress={() => setFresh(s)} />;
        })}
      </div></>}
      <h3>Mes bassins</h3>
      <div class="choices">
        {player.basins.map((b) => <Choice key={b.species} art={<Icon name="build" size={44} />} title={`+${spaceStep} places`} sub={`Bassin de ${SPECIES_LABEL[b.species].many}, ${total(b.live)}/${b.capacity}`} price={euros(spaceCost)} disabled={player.cash < spaceCost} onPress={() => onPick({ k: 'space', species: b.species })} />)}
        {player.basins.flatMap((b) => QUALITIES.filter((q) => Math.abs(QUALITIES.indexOf(q) - QUALITIES.indexOf(b.quality)) === 1).map((q: Quality) => <Choice key={b.species + q} tone={q} art={<Emo>{QUALITY_LABEL[q].icon}</Emo>} title={`Passer en ${QUALITY_LABEL[q].name.toLowerCase()}`} sub={`Bassin de ${SPECIES_LABEL[b.species].many}. ${QUALITY_LABEL[q].pitch}.`} price={euros(qualityCost)} disabled={player.cash < qualityCost} onPress={() => onPick({ k: 'water', species: b.species, quality: q })} />))}
      </div>
    </Sheet>
  );
}

function CookSheet({ player, raised, onPick, onClose }: SheetProps) {
  const { view } = useTable();
  const lot = lotSize(view.effects);
  return (
    <Sheet title="Cuisiner" onClose={onClose}>
      <p class="lead">Jusqu’à {lot} d’un coup. Cuisiné, puis luxe : la valeur triple à chaque fois.</p>
      <div class="choices">
        {productsOf(player).filter((p) => p.level < 2).map(({ counts, ...p }) => {
          const n = cookable(total(counts), p.level, view.effects);
          const value = n * basePrice(p);
          const more = p.level === 0 && raised.includes(p.species) && n < lot;
          return <Choice key={`${p.species}${p.quality}${p.level}`} art={<Creature species={p.species} level={p.level + 1} size={64} mutant={p.quality === 'toxique'} />} title={`${more ? 'Au moins ' : ''}${count(n, p.species)} → ${p.level === 0 ? 'cuisiné' : 'luxe'}`} sub={more ? 'Les bébés de ton 1er choix s’ajouteront' : p.level === 0 ? total(counts) > n ? `${total(counts) - n} restent dans l’eau pour faire des bébés` : 'Il n’en restera plus dans l’eau' : 'Dressé à la pince à épiler'} price={<><s>{euros(value)}</s> {euros(value * CONFIG.transform.factor)}</>} onPress={() => onPick({ k: 'transform', ...p } as Action)} />;
        })}
      </div>
    </Sheet>
  );
}

const moodTag = (view: View, item: Product & { tint: Tint }): string | null => {
  if (isBanned(view.effects, item)) return 'invendable';
  const x = moodFactor(view.effects, item, {});
  return x > 1 ? `prix x ${String(x).replace('.', ',')}` : x < 1 ? 'en baisse' : null;
};

/** Prix moyen à la pièce, avec l'effet du JT, des lois et des faux avis, avant celui de la concurrence. */
function unitPrice(view: View, product: Product, counts: Counts): number {
  const open = (Object.entries(counts) as [Tint, number][]).filter(([tint]) => !isBanned(view.effects, { ...product, tint }));
  const n = open.reduce((sum, [, q]) => sum + q, 0);
  const value = open.reduce((sum, [tint, q]) => sum + q * moodFactor(view.effects, { ...product, tint }, counts), 0);
  return (basePrice(product) * value * boostOf(view) * (view.me.badReviews ? CONFIG.tricks.avis.factor : 1)) / Math.max(1, n);
}

function SellSheet({ player, onPick, onClose }: SheetProps) {
  const { view } = useTable();
  const goods = productsOf(player);
  const [index, setIndex] = useState<number | null>(goods.length === 1 ? 0 : null);
  if (index === null) {
    return (
      <Sheet title="Vendre" onClose={onClose}>
        <p class="lead">Moins vous êtes à vendre la même espèce, plus c’est cher.</p>
        <div class="choices">{goods.map(({ counts, ...p }, i) => { const banned = allBanned(view, { ...p, counts }); return <Choice key={i} disabled={banned} art={<Creature species={p.species} level={p.level} mutant={p.quality === 'toxique'} size={64} />} title={`${total(counts)} ${productName(p.species, p.level, total(counts))}`} sub={banned ? 'Interdit à la vente cette manche' : QUALITY_LABEL[p.quality].name} price={banned ? <Emo>🚫</Emo> : `≈ ${euros(unitPrice(view, p, counts))} pièce`} onPress={() => setIndex(i)} />; })}</div>
      </Sheet>
    );
  }
  const { counts, ...product } = goods[index];
  return <SellCounter counts={counts} product={product} onSell={(chosen) => onPick({ k: 'sell', ...product, counts: chosen })} onClose={onClose} back={goods.length > 1 ? () => setIndex(null) : undefined} />;
}

function SellCounter({ counts, product, onSell, onClose, back }: { counts: Counts; product: Product; onSell: (counts: Counts) => void; onClose: () => void; back?: () => void }) {
  const { view } = useTable();
  const tints = Object.keys(counts) as Tint[];
  const sellable = (tint: Tint) => (isBanned(view.effects, { ...product, tint }) ? 0 : counts[tint] ?? 0);
  // Arrondi sur le total, pas couleur par couleur : la moitié de 11 fait 6, pas 8.
  const fill = (share: number): Counts => {
    let seen = 0; let taken = 0;
    return Object.fromEntries(tints.map((t) => { seen += sellable(t); const n = Math.round(seen * share) - taken; taken += n; return [t, n]; }));
  };
  const last = view.round >= view.rounds;
  const [chosen, setChosen] = useState<Counts>(() => fill(product.level === 0 && !last ? 0.5 : 1)); // par défaut, on garde de quoi faire des bébés
  const change = (tint: Tint, by: number) => { play('tap'); setChosen({ ...chosen, [tint]: Math.max(0, Math.min(sellable(tint), (chosen[tint] ?? 0) + by)) }); };
  const n = total(chosen);
  const value = tints.reduce((sum, tint) => sum + (chosen[tint] ?? 0) * basePrice(product) * moodFactor(view.effects, { ...product, tint }, chosen), 0);
  const half = (view.me.badReviews ? CONFIG.tricks.avis.factor : 1) * boostOf(view);
  const ordered = orderOf(view.effects) === product.species;
  const worth = (sellers: number) => euros(value * marketFactor(sellers) * half);
  const left = total(counts) - n;
  return (
    <Sheet title={`Vendre des ${productName(product.species, product.level)}`} onClose={onClose} back={back}>
      <div class="pills wide"><button type="button" onClick={() => setChosen(fill(1))}>Tout</button><button type="button" onClick={() => setChosen(fill(0.5))}>La moitié</button></div>
      <ul class="steppers">
        {tints.map((tint) => {
          const tag = moodTag(view, { ...product, tint });
          return (
            <li key={tint} class={sellable(tint) ? '' : 'banned'}>
              <Creature species={product.species} tint={tint} level={product.level} mutant={product.quality === 'toxique'} size={58} />
              <span><b>{tint === 'nature' ? SPECIES_LABEL[product.species].many : COLOR_LABEL[tint].many}</b>{tag && <small class={tag.startsWith('prix') ? 'up' : 'down'}>{tag}</small>}</span>
              <button type="button" class="round" aria-label={`Moins de ${COLOR_LABEL[tint].many}`} disabled={!chosen[tint]} onClick={() => change(tint, -1)}>−</button>
              <output>{chosen[tint] ?? 0}</output>
              <button type="button" class="round" aria-label={`Plus de ${COLOR_LABEL[tint].many}`} disabled={(chosen[tint] ?? 0) >= sellable(tint)} onClick={() => change(tint, 1)}>+</button>
            </li>
          );
        })}
      </ul>
      {product.level === 0 && !last && <p class={`tip ${left < 3 ? 'warn' : ''}`}>{left === 0 ? 'Attention : plus personne dans l’eau pour faire des bébés !' : left < 3 ? `Attention : il ne restera que ${count(left, product.species)} pour faire des bébés.` : `Il restera ${count(left, product.species)} dans l’eau.`}</p>}
      {ordered && <p class={`tip ${product.level > CONFIG.order.maxLevel ? 'warn' : 'good'}`}>{product.level > CONFIG.order.maxLevel ? 'La commande du jour ne concerne pas le luxe. Mais tous ses vendeurs seront sur ton étal.' : `Commande du jour : prix x ${CONFIG.order.factor}, déjà compté. Les autres le savent aussi.`}</p>}
      {view.taxDue && <p class="tip">{taxTip(view)}</p>}
      <div class="stick till">
        <div class="range"><span class="best"><small>Seul à vendre</small><b>{worth(1)}</b></span><span><small>À deux</small><b>{worth(2)}</b></span><span class="worst"><small>À 4 et plus</small><b>{worth(4)}</b></span></div>
        <RivalStock view={view} species={product.species} />
        <Button big tone="yolk" disabled={n === 0} onPress={() => onSell(Object.fromEntries(Object.entries(chosen).filter(([, q]) => q)))}>Vendre {n > 0 ? `${n} ${n > 1 ? SPECIES_LABEL[product.species].many : SPECIES_LABEL[product.species].one}` : ''}{product.level ? ` ${levelWord(product.level, product.species, n > 1)}` : ''}</Button>
      </div>
    </Sheet>
  );
}

function TrickSheet({ player, onPick, onClose }: SheetProps) {
  const { view } = useTable();
  const [trick, setTrick] = useState<Trick | null>(null);
  if (!trick) {
    return (
      <Sheet title="Coup bas" onClose={onClose}>
        <p class="lead">Personne ne saura que c’est toi. Sauf si la victime paie une enquête.</p>
        <div class="choices">{(Object.keys(TRICKS) as Trick[]).filter((t) => t !== 'espion' || view.round < view.rounds).map((t) => { const cost = trickCost(view.effects, CONFIG.tricks[t].cost); return <Choice key={t} tone="plum" art={<Emo>{TRICKS[t].icon}</Emo>} title={TRICKS[t].name} sub={TRICKS[t].pitch} price={cost ? euros(cost) : 'gratuit'} disabled={player.cash < cost} onPress={() => setTrick(t)} />; })}</div>
      </Sheet>
    );
  }
  return (
    <Sheet title="À qui le tour ?" onClose={onClose} back={() => setTrick(null)}>
      <p class="lead"><Emo>{TRICKS[trick].icon}</Emo> {TRICKS[trick].pitch}</p>
      <div class={`faces ${view.players.length > 10 ? 'many' : ''}`}>{view.podium!.map((id, i) => ({ ...who(view, id)!, rank: i + 1 })).filter((p) => p.id !== view.you).map((p) => <button type="button" key={p.id} onClick={() => { play('sneaky'); onPick({ k: 'trick', trick, target: p.id }); }}><Seat player={p} size={70} note={p.rank === 1 ? <><Emo>👑</Emo> 1er</> : `${p.rank}e`} /></button>)}</div>
    </Sheet>
  );
}

/** Mini-formulaire absurde : trois réponses en dix secondes pour toucher l'aide complète. */
function AidForm({ index }: { index: number }) {
  const { view, send, say } = useTable();
  const form = FORMS[index];
  const [step, setStep] = useState(-1);
  const seconds = CONFIG.timers.aidForm;
  const [left, setLeft] = useState<number>(seconds);
  const started = step >= 0;
  useEffect(() => {
    if (!started || view.paused) return; // en pause, on recommence le décompte
    setLeft(seconds);
    const end = performance.now() + seconds * 1000;
    const timer = setInterval(() => {
      const now = Math.ceil((end - performance.now()) / 1000);
      setLeft(now);
      if (now > 0) return;
      clearInterval(timer); say(`Guichet fermé ! Tu reçois quand même ${CONFIG.aid.late} €.`); send({ t: 'aid', onTime: false });
    }, 250);
    return () => clearInterval(timer);
  }, [started, view.paused]);
  return (
    <div class="veil center">
      <div class="paper" role="dialog" aria-modal="true" aria-label={form.title}>
        <span class="seal"><Emo>🏛️</Emo></span>
        <h2>{form.title}</h2>
        {step < 0 ? (
          <>
            <p>Ta caisse sonne creux : {euros(view.me.cash)}. L’État veut bien t’aider, mais il y a un formulaire.</p>
            <p><b>3 questions en {seconds} secondes : {CONFIG.aid.full} €.</b><br />Trop lent : {CONFIG.aid.late} €.</p>
            <Button big tone="sea" onPress={() => setStep(0)}>Remplir le formulaire</Button>
          </>
        ) : (
          <>
            <p class="countdown">{left} s</p>
            <i class="fuse" key={String(view.paused)} style={{ animationDuration: `${seconds}s`, animationPlayState: view.paused ? 'paused' : 'running' }} />
            <p class="question">{step + 1}. {form.questions[step].q}</p>
            {form.questions[step].a.map((answer) => <Button key={answer} big tone="cream" onPress={() => { if (step === 2) { play('coin'); say(`Dossier accepté : +${CONFIG.aid.full} € !`); send({ t: 'aid', onTime: true }); } else setStep(step + 1); }}>{answer}</Button>)}
          </>
        )}
      </div>
    </div>
  );
}
