import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import * as engine from '../src/engine';
import { marketFactor, orderOf } from '../src/engine/core';
import { drawOrder } from '../src/engine/news';
import { total } from '../src/content/labels';
import type { Action, GameState, Vote } from '../src/engine/types';
import { botPlan, STYLES } from '../src/bots/bot';
import { calm, ctxOf, idle, lobby, managing, seeded } from './helpers';

const sell = (counts: object, extra: object = {}) => ({ k: 'sell', species: 'crevette', quality: 'normal', level: 0, counts, ...extra }) as Action;
const trick = (name: string, target: string) => ({ k: 'trick', trick: name, target }) as Action;
/** Joue une manche avec les choix donnés ; les autres ne font qu'élever. */
function run(s: GameState, plans: Record<string, Action[]>, ctx = calm): GameState {
  for (const p of s.players) s = engine.setPlan(s, p.id, plans[p.id] ?? [idle, idle]);
  return engine.advance(s, ctx);
}
const me = (s: GameState, id = 'p1') => engine.playerOf(s, id)!;
const shrimps = (s: GameState, id = 'p1') => total(me(s, id).basins[0].live);

describe('salon', () => {
  it('nettoie les pseudos et refuse les doublons', () => {
    expect(engine.cleanName('  <b>Léa\u0000   Rose  ')).toBe('bLéa Rose');
    expect(() => engine.addPlayer(lobby(), { name: 'JOUEUR 1' })).toThrow('déjà pris');
    expect(() => engine.addPlayer(lobby(), { name: '  ' })).toThrow('pseudo');
    expect(() => engine.addPlayer(lobby(12), { name: 'Trop' })).toThrow('complète');
  });
  it('donne à chacun une crevette différente', () => {
    const s = lobby(12);
    expect(new Set(s.players.map((p) => p.avatar)).size).toBe(12);
    expect(() => engine.pickAvatar(s, 'p1', s.players[1].avatar)).toThrow('déjà prise');
  });
  it('exige quatre joueurs et démarre avec 10 crevettes et 100 €', () => {
    expect(() => engine.startGame(lobby(3), ctxOf())).toThrow('4 joueurs');
    const s = engine.startGame(lobby(), ctxOf());
    expect(s.phase).toBe('setup');
    expect(me(s).cash).toBe(100);
    expect(shrimps(s)).toBe(10);
  });
});

describe('choix secrets', () => {
  it('refuse ce qui est impossible', () => {
    const s = managing();
    const bad = (plan: unknown, message: string) => expect(() => engine.setPlan(s, 'p1', plan)).toThrow(message);
    bad([], 'deux actions');
    bad([idle, idle, idle], 'deux actions');
    bad('n’importe quoi', 'deux actions');
    bad([idle, null], 'deux actions');
    bad([idle, { k: 'raise', species: 'dragon' }], 'Espèce');
    bad([idle, { k: 'raise', species: 'moule' }], 'pas ce bassin');
    bad([idle, { k: 'unlock', species: 'saumon', quality: 'bio' }], 'manche 4');
    bad([idle, { k: 'water', species: 'crevette', quality: 'normal' }], 'cran');
    bad([idle, sell({ doree: 5 })], 'au moins un');
    bad([idle, trick('poison', 'p1')], 'toi-même');
    bad([idle, trick('poison', 'p99')], 'Cible');
    bad([idle, trick('toString', 'p2')], 'inconnu');
    bad([sell({ rose: 1 }, { level: 7 }), idle], 'Produit');
    bad([{ k: 'space', species: 'crevette' }, { k: 'unlock', species: 'huitre', quality: 'normal' }], 'euros');
  });
  it('prévoit le résultat du premier choix pour le second', () => {
    const s = managing();
    const after = engine.project(me(s), [{ k: 'transform', species: 'crevette', quality: 'normal', level: 0 }], s);
    expect(total(after.fridge[0].counts)).toBe(8);
    expect(total(me(s).basins[0].live)).toBe(10); // l'original n'a pas bougé
    const cooked = sell(after.fridge[0].counts, { level: 1 });
    expect(() => engine.setPlan(s, 'p1', [{ k: 'transform', species: 'crevette', quality: 'normal', level: 0 }, cooked])).not.toThrow();
  });
  it('joue le seul choix fait quand le temps s’écoule, et complète l’autre', () => {
    const s = engine.setPlan(managing(), 'p1', [{ k: 'unlock', species: 'moule', quality: 'normal' }]);
    expect(engine.hasAnswered(s, 'p1')).toBe(false);
    expect(engine.settle(s, calm).grace).toBeNull();
    const after = engine.tick(s, { ...calm, now: 45_000 });
    expect(me(after).basins.map((b) => b.species)).toEqual(['crevette', 'moule']);
    expect(after.plans.p1).toHaveLength(2);
    expect(me(after).notes[0].text).toContain('1er choix');
  });
  it('joue un choix par défaut pour un joueur absent', () => {
    let s = managing();
    for (const id of ['p2', 'p3', 'p4']) s = engine.setPlan(s, id, [idle, idle]);
    s = engine.advance(s, calm);
    expect(me(s).cash).toBeGreaterThan(100);
    expect(me(s).notes[0].text).toContain('Trop tard');
  });
});

describe('marché', () => {
  it('paie plus cher un vendeur seul et baisse avec chaque concurrent', () => {
    const prices = [1, 2, 3, 4].map((n) => marketFactor(n));
    expect(prices[0]).toBe(CONFIG.market.bySellers[0]);
    expect(prices[1]).toBeLessThan(1); // partager doit coûter, même à deux
    expect(marketFactor(12)).toBe(prices[3]);
    expect([...prices].sort((a, b) => b - a)).toEqual(prices);
  });
  it('applique solo, qualité et transformation', () => {
    const s = managing(4, (d) => { me(d).fridge = [{ species: 'crevette', quality: 'bio', level: 2, counts: { rose: 2 } }]; });
    const after = run(s, { p1: [sell({ rose: 2 }, { quality: 'bio', level: 2 }), idle] });
    expect(me(after).cash).toBe(100 + 2 * 10 * 2 * 9 * 1.5);
  });
  it('bloque une couleur invendable, puis double son prix', () => {
    const ban = managing(4, (d) => { d.effects = [{ k: 'ban', on: { color: 'rose' } }]; });
    expect(() => engine.setPlan(ban, 'p1', [sell({ rose: 4 }), idle])).toThrow('au moins un');
    const boom = managing(4, (d) => { d.effects = [{ k: 'price', on: { color: 'rose' }, x: 2 }]; });
    expect(me(run(boom, { p1: [sell({ rose: 2, bleue: 1 }), idle] })).cash).toBe(100 + (2 * 2 + 1) * 10 * 1.5);
  });
  it('paie mieux le brut et le cuisiné de la commande du jour, jamais le luxe ni une autre espèce', () => {
    const order = (level: 0 | 1 | 2, species: 'crevette' | 'moule' = 'crevette') => {
      const s = managing(4, (d) => { d.effects = [{ k: 'order', species }]; if (level) me(d).fridge = [{ species: 'crevette', quality: 'normal', level, counts: { rose: 2 } }]; });
      const after = run(s, { p1: [sell({ rose: 2 }, { level }), idle] });
      return { cash: me(after).cash - 100, stall: after.steps.find((x) => x.k === 'market') };
    };
    expect(order(0).cash).toBe(2 * 10 * 1.5 * CONFIG.order.factor);
    expect(order(1).cash).toBe(2 * 30 * 1.5 * CONFIG.order.factor);
    expect(order(2).cash).toBe(2 * 90 * 1.5);
    expect(order(1).cash).toBeGreaterThanOrEqual(order(2).cash); // sinon personne ne répond à la commande
    expect(order(0, 'moule').cash).toBe(2 * 10 * 1.5);
    expect(order(0).stall).toMatchObject({ order: true });
    expect(order(0, 'moule').stall).toMatchObject({ order: false });
    expect(order(2).stall).toMatchObject({ order: false }); // que du luxe : la commande n'a rien payé
  });
  it('annonce la commande la veille, la tient le lendemain, et n’en promet pas après la fin', () => {
    let s = managing(4, (d) => { d.rounds = 5; d.voteKinds = []; });
    let promised: string | null = null;
    for (let round = 2; round <= 5; round += 1) {
      while (s.phase !== 'recap') s = engine.advance(s, ctxOf(round));
      promised = s.nextOrder;
      s = engine.advance(s, ctxOf(round));
      const banned = s.effects.some((e) => e.k === 'ban' && 'species' in e.on && e.on.species === promised);
      expect(orderOf(s.effects)).toBe(banned ? null : promised);
      expect(engine.viewFor(s, 'p1', 0).nextOrder).toBe(s.nextOrder);
    }
    expect(promised).toBe('crevette'); // personne n'a rien d'autre
    expect(s.nextOrder).toBeNull();
  });
  it('commande une espèce répandue, différente de la veille, et que le JT ne vise pas', () => {
    const mussels = { species: 'moule' as const, quality: 'normal' as const, capacity: 24, live: { nature: 5 } };
    const s = managing(4, (d) => { d.players.slice(0, 2).forEach((p) => p.basins.push(structuredClone(mussels))); d.players[0].basins.push({ ...mussels, species: 'huitre' }); });
    const drawn = (change: Partial<GameState>) => new Set(Array.from({ length: 20 }, (_, i) => drawOrder({ ...s, ...change }, ctxOf(i))));
    expect(drawn({})).toEqual(new Set(['crevette', 'moule']));
    expect(drawn({ effects: [{ k: 'order', species: 'crevette' }] })).toEqual(new Set(['moule']));
    expect(drawn({ nextEvent: { id: 'x', icon: '', title: '', body: '', effects: [{ k: 'ban', on: { species: 'moule' } }] } })).toEqual(new Set(['crevette']));
  });
  it('annule la commande d’une espèce interdite à la vente', () => {
    let s = managing(4, (d) => { d.phase = 'recap'; d.voteKinds = []; d.nextOrder = 'crevette'; d.nextEvent = { id: 'x', icon: '', title: '', body: '', effects: [{ k: 'ban', on: { species: 'crevette' } }] }; });
    s = engine.advance(s, ctxOf());
    expect(s.phase).toBe('jt');
    expect(orderOf(s.effects)).toBeNull();
  });
  it('annule les modes de couleur avec la loi d’égalité, et récompense la diversité', () => {
    const equal = managing(4, (d) => { d.effects = [{ k: 'price', on: { color: 'rose' }, x: 2 }, { k: 'ban', on: { color: 'bleue' } }, { k: 'sameColors' }]; });
    expect(me(run(equal, { p1: [sell({ rose: 1, bleue: 1 }), idle] })).cash).toBe(130);
    const mix = managing(4, (d) => { d.effects = [{ k: 'diversity' }]; });
    expect(me(run(mix, { p1: [sell({ rose: 1, bleue: 1, noire: 1 }), idle] })).cash).toBe(100 + Math.round(30 * 1.5 * 1.5));
  });
  it('n’élève jamais au-delà de la place disponible', () => {
    const after = run(managing(4, (d) => { me(d).basins[0].live = { rose: 19 }; }), {});
    expect(shrimps(after)).toBe(20);
  });
});

describe('coups bas', () => {
  it('vole des crevettes sans donner le nom du coupable', () => {
    const s = run(managing(4, (d) => { me(d).basins[0].live = { rose: 2 }; }), { p1: [trick('vol', 'p2'), sell({ rose: 1 })] });
    const reveal = engine.viewFor({ ...s, step: s.steps.length - 1 }, 'p2', 0);
    expect(shrimps(s)).toBe(1 + CONFIG.tricks.vol.max);
    expect(reveal.cases).toHaveLength(1);
    expect(reveal.cases[0].culprit).toBeUndefined();
    expect(JSON.stringify(reveal.steps)).not.toContain('Joueur 1');
    expect(engine.viewFor({ ...s, step: s.steps.length - 1 }, 'p1', 0).cases[0].culprit).toBe('p1');
  });
  it('limite et rembourse les coups bas contre une même victime', () => {
    const s = run(managing(5), Object.fromEntries(['p1', 'p2', 'p3', 'p4'].map((id) => [id, [trick('poison', 'p5'), idle]])));
    expect(s.cases.filter((c) => c.ok)).toHaveLength(CONFIG.maxTricksPerVictim);
    expect(['p1', 'p2', 'p3', 'p4'].filter((id) => me(s, id).cash === 100)).toHaveLength(2);
  });
  it('sabote la cuisine et divise les ventes par deux', () => {
    const cook: Action = { k: 'transform', species: 'crevette', quality: 'normal', level: 0 };
    expect(me(run(managing(), { p1: [cook, idle], p2: [trick('sabotage', 'p1'), idle] })).fridge).toHaveLength(0);
    expect(me(run(managing(), { p1: [sell({ rose: 4 }), idle], p2: [trick('avis', 'p1'), idle] })).cash).toBe(130);
    expect(me(run(managing(), { p1: [sell({ rose: 1 }), sell({ bleue: 1 })], p2: [trick('sabotage', 'p1'), idle] })).cash).toBe(100 + 30 - 25);
  });
  it('garde les faux avis pour la vente suivante, une seule fois', () => {
    let s = run(managing(), { p2: [trick('avis', 'p1'), idle] });
    expect(me(s).badReviews).toBe(true);
    s = run({ ...structuredClone(s), phase: 'manage', round: 2, plans: {}, effects: [], deadline: 45_000 }, { p1: [sell({ rose: 1 }), idle] });
    expect(me(s).notes.find((n) => n.icon === '💰')?.text).toContain('faux avis');
    expect(me(s).badReviews).toBeUndefined();
  });
  it('garde les faux avis tant que rien n’est vendu', () => {
    const s = run(managing(4, (d) => { me(d).badReviews = true; }), {}); // élever n'est pas vendre
    expect(me(s).badReviews).toBe(true);
  });
  it('vole une autre espèce si la cible n’a plus de crevettes', () => {
    const s = run(managing(4, (d) => { me(d, 'p2').basins = [{ species: 'crevette', quality: 'normal', capacity: 20, live: {} }, { species: 'moule', quality: 'normal', capacity: 24, live: { nature: 6 } }]; }), { p1: [trick('vol', 'p2'), idle], p2: [{ k: 'raise', species: 'moule' }, { k: 'raise', species: 'moule' }] });
    expect(me(s).stats.vol).toBe(CONFIG.tricks.vol.other);
    expect(me(s).cash).toBe(100 - CONFIG.tricks.vol.cost + CONFIG.tricks.vol.other * CONFIG.species.moule.price);
  });
  it('vole d’abord les plats cuisinés, jamais le luxe', () => {
    const s = run(managing(4, (d) => { me(d, 'p2').fridge = [{ species: 'crevette', quality: 'bio', level: 1, counts: { rose: 3 } }, { species: 'crevette', quality: 'bio', level: 2, counts: { rose: 3 } }]; }), { p1: [trick('vol', 'p2'), idle] });
    expect(me(s).fridge).toEqual([{ species: 'crevette', quality: 'bio', level: 1, counts: { rose: 3 } }]);
    expect(me(s, 'p2').fridge.map((l) => l.level)).toEqual([2]);
  });
  it('met en concurrence tous les vendeurs d’une même espèce', () => {
    const s = run(managing(4, (d) => { me(d).fridge = [{ species: 'crevette', quality: 'normal', level: 2, counts: { rose: 2 } }]; }), { p1: [sell({ rose: 2 }, { level: 2 }), idle], p2: [sell({ rose: 1 }), idle] });
    const stalls = s.steps.filter((x) => x.k === 'market');
    expect(stalls).toHaveLength(1);
    expect(stalls[0].rows.map((r) => r.id)).toEqual(['p2', 'p1']);
    expect(me(s).cash).toBe(100 + Math.round(180 * marketFactor(2)));
  });
  it('fait tourner la parole entre humains seulement', () => {
    const s = managing(4, (d) => { d.players[1].bot = true; });
    const crierAt = (round: number) => {
      let next = { ...structuredClone(s), rounds: 9, round: round - 1, phase: 'recap' as GameState['phase'], voteKinds: [] };
      next = engine.advance(next, ctxOf()) as typeof next;
      return engine.viewFor(engine.setConnected(next, 'p1', round !== 2), 'p3', 0).crier; // une coupure ne change pas la parole en cours
    };
    expect([1, 2, 3, 4].map(crierAt)).toEqual(['p1', 'p3', 'p4', 'p1']);
  });
  it('montre tout à l’espion, à lui seul', () => {
    const s = run(managing(), { p1: [trick('espion', 'p2'), idle] });
    expect(me(s).intel?.target).toBe('p2');
    expect(me(s).intel?.actions).toHaveLength(2);
    expect(JSON.stringify(engine.viewFor(s, 'p3', 0))).not.toContain('"intel":{');
  });
  it('punit le toxique dénoncé, ou le dénonciateur qui se trompe', () => {
    const toxic = managing(4, (d) => { me(d, 'p2').basins[0].quality = 'toxique'; });
    const right = run(toxic, { p1: [trick('fraude', 'p2'), idle] });
    expect(me(right).cash).toBe(120);
    expect(me(right, 'p2').cash).toBe(60);
    expect(me(run(managing(), { p1: [trick('fraude', 'p2'), idle] })).cash).toBe(70);
  });
  it('permet à la victime de payer une enquête', () => {
    let s = run(managing(), { p1: [trick('poison', 'p2'), idle] });
    while (s.phase === 'reveal') s = engine.advance(s, calm);
    const [file] = s.cases;
    expect(() => engine.investigate(s, 'p3', file.id)).toThrow();
    s = engine.investigate(s, 'p2', file.id);
    expect(engine.viewFor(s, 'p4', 0).cases[0].culprit).toBe('p1');
    expect(() => engine.investigate(s, 'p2', file.id)).toThrow();
  });
  it('respecte la trêve', () => {
    const s = managing(4, (d) => { d.effects = [{ k: 'noTricks' }]; });
    expect(() => engine.setPlan(s, 'p1', [trick('vol', 'p2'), idle])).toThrow('Pas de coup bas');
  });
});

describe('État et accidents', () => {
  it('ne taxe que les ventes du jour, selon le classement affiché avant les ventes', () => {
    const taxed = (d: GameState) => { d.round = 2; d.taxRule = { kind: 'normal' }; d.players.forEach((p, i) => { p.cash = 100 * (i + 1); }); };
    const s = run(managing(4, taxed), { p4: [sell({ rose: 4 }), idle], p2: [sell({ rose: 4 }), idle] });
    const stall = s.steps.find((x) => x.k === 'market')!; const tax = s.steps.find((x) => x.k === 'tax')!;
    if (stall.k !== 'market' || tax.k !== 'tax') throw new Error('étapes manquantes');
    const earned = Object.fromEntries(stall.rows.map((r) => [r.id, r.revenue]));
    // Seules les ventes du jour sont taxées, selon le rang en caisse : 400 € qui dorment ne paient rien.
    // Le taux suit le classement d'avant les ventes : p4 est première (40 %), p2 troisième (un tiers de 40 %).
    const paid = [Math.round(earned.p4 * CONFIG.tax.max), Math.round(earned.p2 * CONFIG.tax.max / 3)];
    expect(tax.rows).toEqual([{ id: 'p4', amount: paid[0] }, { id: 'p3', amount: 0 }, { id: 'p2', amount: paid[1] }, { id: 'p1', amount: 0 }]);
    expect([me(s, 'p3').cash, me(s, 'p1').cash, me(s, 'p4').cash]).toEqual([300, 100, 400 + earned.p4 - paid[0]]);
    const quiet = run(managing(4, taxed), {});
    expect(quiet.steps.some((x) => x.k === 'tax')).toBe(false);
    expect(quiet.steps.flatMap((x) => (x.k === 'facts' ? x.items : [])).some((f) => f.text.includes('percepteur'))).toBe(true);
    expect(run(managing(4, (d) => { d.taxRule = { kind: 'none', president: 'p2' }; }), { p1: [sell({ rose: 4 }), idle] }).steps.some((x) => x.k === 'tax')).toBe(false);
  });
  it('aide les joueurs à sec, plus vite s’ils remplissent le formulaire', () => {
    const broke = { ...managing(4, (d) => { me(d).cash = 5; }), phase: 'jt' as const };
    const s = engine.advance(broke, ctxOf());
    expect(me(s).aid).not.toBeNull();
    expect(me(engine.fileAid(s, 'p1', true)).cash).toBe(5 + CONFIG.aid.full);
    expect(me(engine.fileAid(s, 'p1', false)).cash).toBe(5 + CONFIG.aid.late);
    expect(me(engine.advance(s, calm)).cash).toBeGreaterThanOrEqual(5 + CONFIG.aid.late);
    expect(me(engine.fileAid(engine.fileAid(s, 'p1', true), 'p1', true)).cash).toBe(5 + CONFIG.aid.full);
  });
  it('contrôle le toxique et rend le bio malade', () => {
    const toxic = managing(4, (d) => { d.effects = [{ k: 'control', on: { who: 'all' } }]; me(d).basins[0].quality = 'toxique'; });
    expect(me(run(toxic, {})).stats.fines).toBe(CONFIG.sanitary.fine);
    const bio = managing(4, (d) => { me(d).basins[0].quality = 'bio'; });
    expect(me(run(bio, {}, { now: 0, rng: () => CONFIG.quality.bio.disease / 2 })).stats.dead).toBeGreaterThan(0);
  });
  it('offre des crevettes à qui n’a plus rien', () => {
    const s = managing(4, (d) => { d.phase = 'recap'; me(d).basins[0].live = {}; });
    expect(shrimps(engine.advance(s, ctxOf()))).toBe(CONFIG.rescue);
  });
});

describe('votes', () => {
  const voting = (vote: Partial<Vote>, change: (s: GameState) => void = () => {}) =>
    managing(4, (d) => { d.phase = 'vote'; d.round = 2; d.vote = { kind: 'urssaf', options: d.players.map((p) => ({ id: p.id, label: p.name })), ballots: {}, outcome: null, ...vote }; change(d); });
  const verdict = [{ id: 'guilty', label: 'Coupable' }, { id: 'innocent', label: 'Innocent' }];
  const poll = (s: GameState, ballots: Record<string, string>) => {
    for (const [id, option] of Object.entries(ballots)) s = engine.castVote(s, id, option);
    return engine.advance(s, ctxOf());
  };
  it('interdit de voter pour soi ou hors liste, et garde les bulletins secrets', () => {
    const s = voting({});
    expect(() => engine.castVote(s, 'p1', 'p1')).toThrow('pour soi');
    expect(() => engine.castVote(s, 'p1', 'zzz')).toThrow('inconnu');
    expect(engine.viewFor(engine.castVote(s, 'p1', 'p2'), 'p3', 0).vote?.ballots).toEqual({});
  });
  it('URSSAF : excuses pour un innocent, amende pour un tricheur', () => {
    expect(me(poll(voting({}), { p1: 'p2', p3: 'p2' }), 'p2').cash).toBe(140);
    const shady = voting({}, (d) => { me(d, 'p2').basins[0].quality = 'toxique'; });
    expect(me(poll(shady, { p1: 'p2' }), 'p2').cash).toBe(70);
  });
  it('président : choisit les impôts et prend sa part', () => {
    let s = poll(voting({ kind: 'president' }), { p1: 'p2', p3: 'p2' });
    expect(s.phase).toBe('decree');
    expect(() => engine.signDecree(s, 'p1', 'flat', calm)).toThrow();
    s = engine.signDecree(s, 'p2', 'flat', calm);
    expect(s.taxRule).toEqual({ kind: 'flat', president: 'p2' });
    expect(s.phase).toBe('voteResult');
  });
  it('procès : vrai coupable, erreur judiciaire et acquittement', () => {
    const file = { id: '1-0', round: 1, trick: 'poison' as const, culprit: 'p2', victim: 'p3', solved: false, ok: true };
    const trial = (accused: string) => voting({ kind: 'trial', options: verdict, accused, caseId: '1-0' }, (d) => { d.cases = [file]; });
    expect(() => engine.castVote(trial('p2'), 'p2', 'innocent')).toThrow('accusé');
    const right = poll(trial('p2'), { p1: 'guilty', p3: 'guilty' });
    expect([me(right, 'p2').cash, me(right, 'p3').cash]).toEqual([50, 150]);
    const wrong = poll(trial('p4'), { p1: 'guilty', p3: 'guilty' });
    expect([me(wrong, 'p4').cash, me(wrong, 'p1').cash]).toEqual([130, 85]);
    expect(poll(trial('p2'), { p1: 'guilty', p3: 'innocent' }).vote?.outcome?.title).toBe('Acquittement !');
  });
  it('embargo et référendum changent les règles de la manche', () => {
    const embargo = poll(voting({ kind: 'embargo', options: [{ id: 'crevette', label: '' }, { id: 'moule', label: '' }] }), { p1: 'moule' });
    expect(embargo.effects).toContainEqual({ k: 'ban', on: { species: 'moule' } });
    const law = poll(voting({ kind: 'referendum', options: [{ id: 'paix', label: '' }, { id: 'robin', label: '' }] }), { p1: 'robin' });
    expect(me(engine.advance(law, ctxOf())).cash).toBeGreaterThanOrEqual(125 - 60);
  });
});

describe('honnêteté de l’écran', () => {
  it('vend exactement ce que l’aperçu a cuisiné, quelles que soient les couleurs', () => {
    for (let seed = 1; seed < 30; seed += 1) {
      const s = managing(4, (d) => { me(d).basins[0].live = { rose: 6, bleue: 5, noire: 4, doree: 3 }; });
      const cook = { k: 'transform', species: 'crevette', quality: 'normal', level: 0 } as const;
      const [dish] = engine.project(me(s), [cook], s).fridge;
      const after = me(engine.advance(engine.setPlan(s, 'p1', [cook, { k: 'sell', species: 'crevette', quality: 'normal', level: 1, counts: dish.counts }]), ctxOf(seed)));
      expect(after.fridge).toEqual([]);
    }
  });
  it('explique chaque euro gagné ou perdu dans le bilan', () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const rng = seeded(seed);
      let s = engine.startGame(lobby(6), { now: 0, rng });
      while (s.phase !== 'end') {
        if (s.phase !== 'manage') { s = engine.advance(s, { now: 0, rng }); continue; }
        for (const p of s.players) s = engine.setPlan(s, p.id, botPlan(engine.viewFor(s, p.id, 0), rng, STYLES.crapule));
        const before = s.players.map((p) => p.cash + (p.aid === null ? 0 : CONFIG.aid.late));
        s = engine.advance(s, { now: 0, rng });
        expect(s.players.map((p) => p.cash - p.notes.reduce((sum, n) => sum + (n.delta ?? 0), 0))).toEqual(before);
      }
    }
  });
});

describe('chronos', () => {
  it('met en pause, reprend et avance à la fin du temps', () => {
    const s = managing();
    expect(engine.tick(s, { ...calm, now: 44_999 })).toBe(s);
    const paused = engine.pause(s, { ...calm, now: 40_000 });
    expect(engine.tick(paused, { ...calm, now: 99_999 })).toBe(paused);
    expect(engine.resume(paused, { ...calm, now: 100_000 }).deadline).toBe(105_000);
    expect(engine.tick(s, { ...calm, now: 45_000 }).phase).toBe('reveal');
  });
  it('n’attend que les joueurs connectés', () => {
    let s = engine.setConnected(managing(), 'p4', false);
    for (const id of ['p1', 'p2']) s = engine.setPlan(s, id, [idle, idle]);
    expect(engine.settle(s, calm)).toBe(s);
    s = engine.setPlan(s, 'p3', [idle, idle]);
    expect(engine.settle(s, { ...calm, now: 14_000 }).grace).toBeNull(); // p4 vient de décrocher : on l'attend
    expect(engine.settle(s, { ...calm, now: 16_000 }).grace).toBe(17_500);
  });
  it('rend tout son temps à qui change d’avis', () => {
    let s = managing();
    for (const id of ['p1', 'p2', 'p3', 'p4']) s = engine.settle(engine.setPlan(s, id, [idle, idle]), calm);
    expect(s).toMatchObject({ grace: 1500, deadline: 45_000 });
    s = engine.settle(engine.setPlan(s, 'p1', null), calm);
    expect(engine.tick(s, { ...calm, now: 44_000 }).phase).toBe('manage');
  });
  it('refuse les actions trafiquées et jette les champs inconnus', () => {
    const s = managing();
    for (const bad of [{ k: 'trick', trick: ['poison'], target: 'p2' }, { k: 'trick', trick: 'toString', target: 'p2' }, { k: 'raise', species: ['crevette'] }, { k: 'water', species: 'crevette', quality: ['bio'] }, { k: 'nope', species: 'crevette', quality: 'bio', level: 0 }, null, 3]) {
      expect(() => engine.setPlan(s, 'p1', [idle, bad])).toThrow(engine.GameError);
    }
    const plan = engine.setPlan(s, 'p1', [idle, { ...idle, surprise: 'x'.repeat(50) }]).plans.p1;
    expect(plan[1]).toEqual(idle);
  });
});
