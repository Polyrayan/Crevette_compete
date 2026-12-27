// Une vraie table en mode texte : plusieurs testeurs jouent la même partie, sans chrono ni robots.
// Usage : npx tsx scripts/table.ts <journal.jsonl> <port> Ines,Sarah,... [manches]
// GET /<nom> : l'écran du moment, dès qu'il y a quelque chose à faire. POST /<nom> : une réponse.
import { appendFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { CONFIG } from '../src/config';
import { describe, pledgeWords, productName, QUALITIES, QUALITY_LABEL, SPECIES, SPECIES_LABEL, total, TRICKS } from '../src/content/labels';
import { DECREES } from '../src/content/votes';
import * as engine from '../src/engine';
import { basePrice, finaleFactor, isBanned, lotSize, marketFactor, moodFactor, orderOf, productsOf } from '../src/engine/core';
import type { Action, Counts, GameState, Level, Player, Quality, Species, Tint, Trick, View } from '../src/engine/types';
import { VOTE_TITLES } from '../src/engine/voting';

const [journal, port, roster, rounds = '8'] = process.argv.slice(2);
const HOLD_MS = 100_000;
const names = roster.split(',');
const ctx = { now: 0, rng: Math.random };
const log = (entry: object): void => appendFileSync(journal, `${JSON.stringify(entry)}\n`);
let state: GameState = engine.setSettings(engine.createGame(), { rounds: Number(rounds) });
for (const name of names) state = engine.addPlayer(state, { name });
state = engine.startGame(state, ctx);
let spoken: { name: string; text: string }[] = [];
const idOf = (name: string): string => { const p = state.players.find((x) => x.name.toLowerCase() === name.toLowerCase()); if (!p) throw new Error(`Personne ne s’appelle ${name}.`); return p.id; };
const nameOf = (id: string): string => engine.playerOf(state, id)!.name;
const LEVEL_WORDS = ['brut', 'cuisine', 'luxe'];

function goods(view: View, me: Player): string[] {
  return productsOf(me).map(({ counts, ...p }) => {
    const open = (Object.entries(counts) as [Tint, number][]).filter(([tint]) => !isBanned(view.effects, { ...p, tint }));
    const value = open.reduce((n, [tint, q]) => n + q * basePrice(p) * moodFactor(view.effects, { ...p, tint }, counts), 0) * (me.badReviews ? CONFIG.tricks.avis.factor : 1) * finaleFactor(view, me.id);
    const gain = (sellers: number): number => Math.round(value * marketFactor(sellers));
    const colors = p.species === 'crevette' ? ` [${Object.entries(counts).filter(([, n]) => n).map(([t, n]) => `${t}=${n}`).join(',')}]` : '';
    return `- ${total(counts)} ${productName(p.species, p.level, total(counts))} (${QUALITY_LABEL[p.quality].name})${colors} : ${open.length ? `le tout ${gain(1)} € seule à vendre, ${gain(2)} € à deux, ${gain(4)} € à quatre et plus` : 'INTERDIT à la vente'}`;
  });
}
const pond = (me: Player): string => me.basins.map((b) => `${SPECIES_LABEL[b.species].many} ${QUALITY_LABEL[b.quality].name} ${total(b.live)}/${b.capacity}`).join(' ; ');

function manage(view: View): string {
  const { me } = view;
  const heard = spoken.map((s) => `  ${s.name} : « ${s.text} »`).join('\n');
  return [
    `=== MANCHE ${view.round}/${view.rounds} === Caisse : ${me.cash} €. Bassins : ${pond(me)}.${me.badReviews ? ' De faux avis attendent ta prochaine vente (moitié prix).' : ''}`,
    `JT : ${view.event!.title}. ${view.event!.body}`, `Effets : ${view.effects.filter((e) => e.k !== 'order').map(describe).join('. ') || 'rien de spécial'}`,
    `${view.effects.filter((e) => e.k === 'order').map(describe).join('') || 'Pas de commande aujourd’hui'}. ${view.nextOrder ? `Commande de DEMAIN : ${SPECIES_LABEL[view.nextOrder].many}.` : ''}`,
    view.taxDue ? `IMPÔTS en fin de manche (${{ normal: 'sur les VENTES DE CE SOIR seulement : 40 % pour la première du classement ci-dessous, de moins en moins ensuite, rien pour la dernière ; qui ne vend rien ne paie rien', heavy: 'jusqu’à 50 % des ventes de ce soir pour la première du classement', flat: '10 % des ventes de ce soir pour tout le monde', none: 'aucun' }[view.taxRule.kind]})` : '',
    `Dans les frigos (public, anonyme) : ${view.pantry.map((r) => `${productName(r.species, r.level)} chez ${r.holders} joueuse${r.holders > 1 ? 's' : ''}`).join(', ') || 'vides'}`,
    view.underdogs.length ? `GRANDE FINALE : tous les prix x ${CONFIG.finale.price} ; coup de pouce à la seconde moitié du classement : x ${CONFIG.finale.price * CONFIG.finale.underdog} pour ${view.underdogs.map(nameOf).join(', ')}. L’invendu sera perdu.` : '',
    view.voteSoon ? `ATTENTION, COUP DE THÉÂTRE : après vos choix (verrouillés), la table votera. ${VOTE_TITLES[view.voteSoon].soon} Le résultat s’appliquera à cette manche.` : '',
    `${view.round < view.rounds ? 'Demain ?' : 'Attention !'} ${view.hint}`, `Classement (stock estimé compris ; à la FIN seule la caisse compte, l'invendu est perdu) : ${view.podium!.map(nameOf).join(' > ')}`,
    `Ton stock :\n${goods(view, me).join('\n') || '- rien'}`,
    me.intel ? `Ton dossier sur ${nameOf(me.intel.target)} : caisse ${me.intel.cash} €, bassins ${me.intel.basins.map((b) => `${total(b.live)} ${b.species} ${b.quality}`).join(', ')}, réserve ${me.intel.fridge.map((l) => `${total(l.counts)} ${productName(l.species, l.level)}`).join(', ') || 'vide'}` : '',
    view.crier === view.you && !spoken.length ? 'À TOI LA PAROLE. Réponds d’abord : annoncer <crevette|moule|huitre|saumon|rien>. Ton annonce s’affiche chez tout le monde, et la révélation dira MENTI ou PAROLE TENUE. Tu as le droit de mentir.' : `Paroles à table :\n${heard || '  (silence)'}`,
    `Cuisine : ${lotSize(view.effects)} pièces max par passage. Réponds avec : jouer <action> ; <action>`,
  ].filter(Boolean).join('\n');
}

function recap(view: View): string {
  const steps = view.steps.flatMap((s) => {
    if (s.k === 'market') return [`Étal des ${SPECIES_LABEL[s.species].many}, prix x${s.factor.toFixed(2)}${s.order ? ' (commande du jour : prix x ' + CONFIG.order.factor + ' sauf luxe)' : ''} : ${s.rows.map((r) => `${nameOf(r.id)} ${r.items.map((i) => `${i.qty} ${productName(s.species, i.level, i.qty)}`).join(' + ')} = ${r.revenue} €`).join(' ; ')}`];
    if (s.k === 'nosale') return ['Personne n’a rien vendu.'];
    if (s.k === 'pledge') return [`LA PAROLE DONNÉE : ${nameOf(s.player)} avait annoncé « Ce soir, ${pledgeWords(s.species)} ». En vrai : ${s.sold.length ? `a mis en vente des ${s.sold.map((x) => SPECIES_LABEL[x].many).join(' et ')}` : 'n’a rien mis en vente'}. Tampon : ${s.kept ? 'PAROLE TENUE' : 'MENTI !'}`];
    if (s.k === 'trick') return [`Coup bas [${s.caseId}] ${TRICKS[s.trick].name} contre ${nameOf(s.victim)} : ${s.text}`];
    if (s.k === 'facts') return s.items.map((i) => `${i.player ? `${nameOf(i.player)} : ` : ''}${i.text}`);
    return [`${s.title} : ${s.rows.map((r) => `${nameOf(r.id)} ${r.amount ? `paie ${r.amount} €` : 'rien'}`).join(', ')}`];
  });
  const mine = view.cases.filter((c) => c.victim === view.you && !c.solved);
  return [`--- BILAN DE LA MANCHE ${view.round} ---`, ...steps, `Pour toi : ${view.me.notes.map((n) => `${n.text}${n.delta ? ` (${n.delta > 0 ? '+' : ''}${n.delta} €)` : ''}`).join(' ')}`,
    `Caisse : ${view.me.cash} €. Classement (stock estimé compris ; à la FIN seule la caisse compte) : ${view.podium!.map(nameOf).join(' > ')}`,
    view.round === view.rounds - 1 ? `DEMAIN, GRANDE FINALE : tous les prix x ${CONFIG.finale.price}, et x ${CONFIG.finale.price * CONFIG.finale.underdog} pour la seconde moitié du classement. Deux actions seulement, puis tout ce qui n’est pas vendu est PERDU.` : '',
    `Réponds : suite${mine.length ? `, ou enquete <numéro> (${CONFIG.investigation} €, révèle à toute la table qui t’a visée) : ${mine.map((c) => c.id).join(', ')}` : ''}`].join('\n');
}

function screen(id: string): string {
  const view = engine.viewFor(state, id, 0);
  switch (view.phase) {
    case 'setup': return `Tu démarres avec 10 crevettes et 100 €. Quelle eau ?\n${QUALITIES.map((q) => `- ${q} : ${QUALITY_LABEL[q].pitch}. ${QUALITY_LABEL[q].detail}`).join('\n')}\nRéponds : eau <bio|normal|toxique>`;
    case 'plea': return `PROCÈS : tu es accusée ${view.vote!.charge}. Réponds : dire <ta défense>`;
    case 'vote': return `VOTE (vos choix de la manche sont verrouillés ; ce vote s’applique à CETTE manche, avant les révélations). ${VOTE_TITLES[view.vote!.kind].title} : ${view.vote!.ask ?? VOTE_TITLES[view.vote!.kind].ask}${view.vote!.accused ? ` Accusée : ${nameOf(view.vote!.accused)}, ${view.vote!.charge}. ${spoken.map((s) => `${s.name} : « ${s.text} »`).join(' ')}` : ''}\n${view.vote!.options.filter((o) => o.id !== id).map((o) => `- ${o.id} : ${o.label}. ${o.sub ?? ''}`).join('\n')}\nRéponds : vote <identifiant>`;
    case 'decree': return `Tu es élue présidente. Quels impôts ?\n${DECREES.map((d) => `- ${d.id} : ${d.label}. ${d.sub}`).join('\n')}\nRéponds : decret <identifiant>`;
    case 'manage': return manage(view);
    case 'recap': return `${lastVote}${recap(view)}`;
    case 'end': return `=== FIN ===\n${view.final!.map((r) => `${r.rank}. ${nameOf(r.id)} ${r.total} € (invendus perdus : ${r.stock} €). ${r.trophy.name} : ${r.trophy.why}`).join('\n')}\n
La partie est finie. Dans ta réponse finale, dis dans cet ordre :
1. Ta note sur 10, et si tu proposerais une revanche ce soir.
2. Le meilleur et le pire moment. Ce qui t’a ennuyée.
3. Comment tu décidais quand vendre et quoi vendre. Sur tes ventes, combien ont été changées par ce que tu pensais des autres ?
4. As-tu senti les autres joueuses au marché ? De « chacune dans son coin » (0) à « je me bats pour chaque client » (10). Donne les manches précises.
5. Les annonces ont-elles servi ? As-tu menti, cru, ou ignoré ?
6. Un seul changement de règle que tu ferais.`;
    default: return '';
  }
}

let lastVote = '';
/** À qui est-ce de répondre ? */
function mustAct(id: string): boolean {
  if (state.phase === 'end') return true;
  if (state.phase === 'manage' && state.crier !== id && !spoken.length) return false;
  return !engine.hasAnswered(state, id);
}
function record(): void {
  log({ t: 'round', round: state.round, event: state.event!.title, effects: state.effects, order: orderOf(state.effects), plans: Object.fromEntries(Object.entries(state.plans).map(([id, p]) => [nameOf(id), p])),
    market: state.steps.flatMap((s) => (s.k === 'market' ? [{ species: s.species, factor: s.factor, order: s.order, rows: s.rows.map((r) => ({ ...r, id: nameOf(r.id) })) }] : [])), wealth: Object.fromEntries(state.players.map((p) => [p.name, engine.wealth(p)])) });
}
/** Saute les écrans où personne n'a de choix à faire. */
function roll(): void {
  for (;;) {
    const { phase } = state;
    const done = state.players.every((p) => engine.hasAnswered(state, p.id));
    if (phase === 'end' || (!done && ['setup', 'plea', 'vote', 'decree', 'manage', 'recap'].includes(phase))) return;
    if (phase === 'voteResult') { const o = state.vote!.outcome!; lastVote = `RÉSULTAT DU VOTE : ${o.title}. ${o.text}\n`; log({ t: 'vote', title: o.title, text: o.text }); }
    if (phase === 'recap') lastVote = '';
    state = engine.advance(state, ctx);
    if (state.phase === 'reveal' && phase !== 'reveal') record();
    if (state.phase === 'manage' && phase === 'jt') { spoken = []; for (const p of state.players) state = engine.fileAid(state, p.id, true); }
    if (state.phase === 'plea') spoken = [];
    if (state.phase === 'end') log({ t: 'end', final: state.final!.map((r) => ({ ...r, id: nameOf(r.id) })) });
  }
}

function readAction(text: string, me: Player): Action {
  const [verb, a = '', b = '', c = 'tout'] = text.trim().toLowerCase().split(/\s+/);
  const species = SPECIES.find((s) => a.startsWith(s)) as Species;
  if (verb === 'elever') return { k: 'raise', species };
  if (verb === 'place') return { k: 'space', species };
  if (verb === 'eau') return { k: 'water', species, quality: b as Quality };
  if (verb === 'bassin') return { k: 'unlock', species, quality: b as Quality };
  if (verb === 'coup') return { k: 'trick', trick: a as Trick, target: idOf(b) };
  const level = LEVEL_WORDS.indexOf(b) as Level;
  const item = productsOf(me).filter((p) => p.species === species && p.level === level).sort((x, y) => total(y.counts) - total(x.counts))[0];
  if (!item) throw new Error(`Tu n’as pas ça en stock : ${text}`);
  const { counts, quality } = item;
  if (verb === 'cuisiner') return { k: 'transform', species, quality, level };
  if (verb !== 'vendre') throw new Error(`Action inconnue : ${text}`);
  if (c.includes('=')) return { k: 'sell', species, quality, level, counts: Object.fromEntries(c.split(',').map((x) => { const [t, n] = x.split('='); return [t, Number(n)]; })) };
  let left = c === 'tout' ? total(counts) : c === 'moitie' ? Math.ceil(total(counts) / 2) : Number(c);
  if (!(left > 0)) throw new Error(`Quantité incomprise : ${c}`);
  const chosen: Counts = {};
  for (const [tint, n] of Object.entries(counts) as [Tint, number][]) { chosen[tint] = Math.min(n, left); left -= chosen[tint]!; }
  return { k: 'sell', species, quality, level, counts: chosen };
}

function answer(name: string, body: string): string {
  const id = idOf(name);
  const [line, ...why] = body.trim().split('\n');
  const [verb, ...rest] = line.trim().split(/\s+/);
  const arg = rest.join(' ');
  log({ t: 'say', round: state.round, phase: state.phase, name, line, why: why.join(' ') });
  if (verb === 'annoncer') {
    if (state.phase !== 'manage' || state.crier !== id || state.pledge) throw new Error('Ce n’est pas à toi d’annoncer, ou c’est déjà fait.');
    const species = SPECIES.find((s) => arg.toLowerCase().startsWith(s)) ?? null;
    if (!species && !arg.toLowerCase().startsWith('rien')) throw new Error('annoncer crevette, moule, huitre, saumon ou rien');
    state = { ...state, pledge: { id, species } };
    spoken = [...spoken, { name, text: `ANNONCE OFFICIELLE : ce soir, ${pledgeWords(species)}.` }];
  } else if (verb === 'dire') {
    if (state.phase === 'manage' && !spoken.length && state.crier !== id) throw new Error('Attends que la personne qui a la parole ait parlé.');
    spoken = [...spoken, { name, text: arg }];
    if (state.phase === 'plea') state = engine.markReady(state, id);
  } else if (verb === 'eau') state = engine.chooseWater(state, id, arg);
  else if (verb === 'vote') state = engine.castVote(state, id, arg);
  else if (verb === 'decret') state = engine.signDecree(state, id, arg, ctx);
  else if (verb === 'suite') state = engine.markReady(state, id);
  else if (verb === 'enquete') { state = engine.investigate(state, id, arg); const file = state.cases.find((c) => c.id === arg)!; roll(); return `L’enquête révèle : c’était ${nameOf(file.culprit)} ! Réponds maintenant : suite`; }
  else if (verb === 'jouer') {
    if (!mustAct(id)) throw new Error('Ce n’est pas le moment.');
    const view = engine.viewFor(state, id, 0);
    const parts = arg.split(';').filter((x) => x.trim());
    if (parts.length !== CONFIG.game.actionsPerRound) throw new Error('Il faut exactement deux actions séparées par « ; ».');
    const plan = parts.reduce<Action[]>((done, part) => [...done, readAction(part, engine.project(view.me, done, view))], []);
    state = engine.setPlan(state, id, plan);
  } else throw new Error(`Commande inconnue : ${verb}`);
  roll();
  return '';
}
const pause = (ms: number): Promise<void> => new Promise((done) => { setTimeout(done, ms); });

createServer(async (request, response) => {
  const reply = (text: string): void => { response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(`${text}\n`); };
  try {
    const name = new URL(request.url!, 'http://x').pathname.slice(1);
    const id = idOf(name);
    let note = '';
    if (request.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      note = answer(name, Buffer.concat(chunks).toString('utf8'));
    }
    if (note) return reply(note);
    for (const start = Date.now(); !mustAct(id) && Date.now() - start < HOLD_MS;) await pause(300);
    reply(mustAct(id) ? screen(id) : 'Les autres réfléchissent encore. Relance la commande de lecture.');
  } catch (error) { reply(`REFUSÉ : ${error instanceof Error ? error.message : String(error)}`); }
}).listen(Number(port), '127.0.0.1', () => { process.stdout.write('prêt\n'); });
