// L'annonce du crieur : publique, libre, et confrontée aux ventes à la révélation.
import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine';
import type { Action, GameState, Species } from '../src/engine/types';
import { calm, idle, managing } from './helpers';

const sell = (species: Species = 'crevette'): Action => ({ k: 'sell', species, quality: 'normal', level: 0, counts: species === 'crevette' ? { rose: 2 } : { nature: 2 } });
/** p1 a la parole au JT, annonce, puis joue. */
function round(pledge: Species | null | undefined, plan: Action[]): GameState {
  let s: GameState = { ...managing(4, (d) => { d.players[0].basins.push({ species: 'moule', quality: 'normal', capacity: 24, live: { nature: 6 } }); }), phase: 'jt', crier: 'p1', ready: [] };
  if (pledge !== undefined) s = engine.announce(s, 'p1', pledge);
  s = engine.advance(s, calm);
  expect(s.phase).toBe('manage');
  for (const p of s.players) s = engine.setPlan(s, p.id, p.id === 'p1' ? plan : [idle, idle]);
  return engine.advance(s, calm);
}
const verdict = (s: GameState) => s.steps.find((x) => x.k === 'pledge');

describe('la parole donnée', () => {
  it('seul le crieur annonce, une seule fois, pendant le JT, et cela vaut « j’ai lu »', () => {
    const jt: GameState = { ...managing(4), phase: 'jt', crier: 'p1', ready: [] };
    expect(() => engine.announce(jt, 'p2', 'crevette')).toThrow('pas à toi');
    expect(() => engine.announce(jt, 'p1', 'licorne')).toThrow('inconnue');
    expect(() => engine.announce({ ...jt, phase: 'manage' }, 'p1', 'crevette')).toThrow();
    const said = engine.announce(jt, 'p1', 'moule');
    expect(said.pledge).toEqual({ id: 'p1', species: 'moule' });
    expect(engine.hasAnswered(said, 'p1')).toBe(true);
    expect(engine.announce(said, 'p1', null)).toBe(said); // on ne se dédit pas
    // Toute la table la voit, télé comprise, jusqu'aux révélations.
    expect(engine.boardFor(said, 0).pledge).toEqual({ id: 'p1', species: 'moule' });
    expect(engine.viewFor({ ...said, phase: 'manage', plans: {} }, 'p3', 0).pledge?.species).toBe('moule');
  });

  it.each([
    ['annonce des moules et en vend', 'moule' as const, [sell('moule'), idle], true],
    ['annonce des moules et vend des crevettes', 'moule' as const, [sell('crevette'), idle], false],
    ['annonce des moules et ne vend rien', 'moule' as const, [idle, idle], false],
    ['annonce « rien » et ne vend rien', null, [idle, idle], true],
    ['annonce « rien » et vend quand même', null, [sell('crevette'), sell('moule')], false],
    ['annonce des crevettes et vend aussi autre chose', 'crevette' as const, [sell('crevette'), sell('moule')], true],
  ])('%s', (_, pledge, plan, kept) => {
    const s = round(pledge, plan);
    expect(verdict(s)).toMatchObject({ k: 'pledge', player: 'p1', species: pledge, kept });
    expect(engine.playerOf(s, 'p1')!.stats[kept ? 'kept' : 'lies']).toBe(1);
    // Le tampon tombe juste après les étals, avant le reste.
    const kinds = s.steps.map((x) => x.k);
    expect(kinds.indexOf('pledge')).toBe(kinds.findLastIndex((k) => k === 'market' || k === 'nosale') + 1);
  });

  it('sans annonce, pas de tampon, et l’annonce ne survit pas à la manche', () => {
    expect(verdict(round(undefined, [sell(), idle]))).toBeUndefined();
    let s = round('moule', [idle, idle]);
    while (s.phase !== 'jt') s = engine.advance(s, calm);
    expect(s.pledge).toBeNull();
  });
});
