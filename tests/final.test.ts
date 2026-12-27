// Fin de partie : seule la caisse compte, l'invendu est perdu.
import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine';
import { defaultPlan } from '../src/engine/actions';
import { marketFactor, stockWorth } from '../src/engine/core';
import { CONFIG } from '../src/config';
import type { Action } from '../src/engine/types';
import { calm, ctxOf, idle, managing } from './helpers';

const toEnd = (s: engine.GameState) => { let state = s; for (let i = 0; state.phase !== 'end' && i < 200; i += 1) state = engine.advance(state, calm); return state; };

describe('fin de partie', () => {
  it('classe sur la caisse seule et montre ce que valaient les invendus', () => {
    const start = managing(4, (s) => {
      s.round = s.rounds;
      s.players[0].cash = 300; s.players[0].basins[0].live = {};
      s.players[1].cash = 200; s.players[1].fridge = [{ species: 'crevette', quality: 'normal', level: 2, counts: { rose: 10 } }];
      s.plans = Object.fromEntries(s.players.map((p) => [p.id, [{ k: 'raise', species: 'crevette' }, { k: 'raise', species: 'crevette' }]]));
    });
    const hoarder = start.players[1];
    const end = toEnd(start);
    const rows = Object.fromEntries(end.final!.map((r) => [r.id, r]));
    for (const p of end.players) expect(rows[p.id].total).toBe(p.cash);
    expect(rows[hoarder.id].stock).toBe(stockWorth(end.players[1]));
    expect(rows[hoarder.id].stock).toBeGreaterThan(900);
    expect(rows[start.players[0].id].rank).toBeLessThan(rows[hoarder.id].rank); // un frigo plein ne rattrape pas 100 € de caisse
    expect(rows[hoarder.id].trophy.name).toMatch(/Frigo/);
  });

  it('prévient à la dernière manche', () => {
    const s = managing(4, (d) => { d.round = d.rounds; });
    expect(engine.boardFor(s, 0).hint).toMatch(/pas vendu ce soir est perdu/);
  });

  it('fait vendre à un absent ses deux meilleurs lots le dernier soir, sans rien garder', () => {
    const s = managing(4, (d) => {
      d.round = d.rounds;
      d.players[0].fridge = [{ species: 'crevette', quality: 'normal', level: 1, counts: { rose: 2 } }, { species: 'crevette', quality: 'normal', level: 2, counts: { bleue: 4 } }];
    });
    const plan = defaultPlan(s.players[0], s);
    expect(plan.map((a) => a.k)).toEqual(['sell', 'sell']);
    expect(plan[0]).toMatchObject({ level: 2 });
    expect(plan[1]).toMatchObject({ level: 0, counts: { rose: 4, bleue: 3, noire: 3 } });
    const before = defaultPlan(s.players[0], { ...s, round: 3 });
    expect(before.map((a) => a.k)).toEqual(['raise', 'sell']);
    // Un seul choix fait à temps : le second est une autre vente, pas un élevage inutile.
    const half = structuredClone(s); half.plans = { [s.players[0].id]: [plan[0]] };
    const done = engine.advance(half, calm);
    expect(done.players[0].fridge.every((l) => l.level !== 2)).toBe(true);
    expect(done.players[0].basins[0].live).toEqual({});
  });

  it('grande finale : prix gonflés pour tous, et encore plus pour la moitié la moins riche', () => {
    let s = managing(4, (d) => { d.round = d.rounds - 1; d.phase = 'recap'; d.taxRule = { kind: 'none', president: 'p1' }; d.voteKinds = []; d.players.forEach((p, i) => { p.cash = 100 * (i + 1); }); });
    s = engine.advance(s, calm);
    expect([s.phase, s.round]).toEqual(['jt', s.rounds]);
    expect(s.underdogs).toEqual(['p2', 'p1']);
    expect(engine.boardFor(s, 0).underdogs).toEqual(['p2', 'p1']);
    s = engine.advance({ ...s, taxRule: { kind: 'none' } }, calm);
    const lot: Action = { k: 'sell', species: 'crevette', quality: 'normal', level: 0, counts: { rose: 2 } };
    for (const p of s.players) s = engine.setPlan(s, p.id, [lot, idle]);
    s = engine.advance(s, calm);
    const stall = s.steps.find((x) => x.k === 'market')!;
    if (stall.k !== 'market') throw new Error('pas d’étal');
    const got = Object.fromEntries(stall.rows.map((r) => [r.id, r.revenue]));
    expect(got.p1).toBe(got.p2);
    expect(got.p3).toBe(got.p4);
    expect(got.p4).toBe(Math.round(2 * 10 * marketFactor(4) * CONFIG.finale.price));
    expect(got.p1).toBe(Math.round(got.p4 * CONFIG.finale.underdog));
  });

  it('ne vote jamais d’embargo le dernier soir', () => {
    for (let seed = 1; seed <= 80; seed += 1) {
      const ctx = ctxOf(seed);
      let s = engine.createGame();
      for (let i = 0; i < 4; i += 1) s = engine.addPlayer(s, { name: `J${i}` });
      s = engine.startGame({ ...s, rounds: 5 }, ctx); // la version courte vote à la dernière manche
      for (let i = 0; i < 400 && s.phase !== 'end'; i += 1) {
        s = engine.advance(s, ctx);
        if (s.round === s.rounds && s.vote) expect(s.vote.kind).not.toBe('embargo');
      }
      expect(s.phase).toBe('end');
    }
  });
});
