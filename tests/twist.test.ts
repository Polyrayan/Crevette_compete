// Le vote tombe après les choix secrets : il s'applique à la manche en cours et peut tout renverser.
import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine';
import type { Action, GameState, VoteKind } from '../src/engine/types';
import { calm, idle, managing } from './helpers';

const sell = (species: 'crevette' | 'moule' = 'crevette'): Action => ({ k: 'sell', species, quality: 'normal', level: 0, counts: species === 'crevette' ? { rose: 4 } : { nature: 4 } });
const trick: Action = { k: 'trick', trick: 'vol', target: 'p2' };
/** Manche de vote : p1 a des moules, chacun fait ses choix, puis le vote s'ouvre. */
function locked(kind: VoteKind, plans: Record<string, Action[]>, pledge?: 'moule'): GameState {
  let s: GameState = { ...managing(4, (d) => { d.round = 2; d.players[0].basins.push({ species: 'moule', quality: 'normal', capacity: 24, live: { nature: 6 } }); }), phase: 'jt', voteSoon: kind, crier: 'p1', ready: [] };
  if (pledge) s = engine.announce(s, 'p1', pledge);
  s = engine.advance(s, calm);
  for (const p of s.players) s = engine.setPlan(s, p.id, plans[p.id] ?? [idle, idle]);
  s = engine.advance(s, calm);
  expect([s.phase, s.vote?.kind]).toEqual(['vote', kind]);
  return s;
}
const all = (s: GameState, option: string) => engine.advance(s.players.reduce((state, p) => (p.id === option ? state : engine.castVote(state, p.id, option)), s), calm);
const p1 = (s: GameState) => engine.playerOf(s, 'p1')!;

describe('coup de théâtre', () => {
  it('ne laisse plus toucher aux choix une fois le vote ouvert', () => {
    const s = locked('embargo', { p1: [sell('moule'), idle] });
    expect(() => engine.setPlan(s, 'p1', [idle, idle])).toThrow('Trop tard');
    expect(engine.viewFor(s, 'p1', 0).plan).toBeNull();
  });

  it('embargo : la vente déjà décidée est annulée, la marchandise reste, et ce n’est pas un mensonge', () => {
    const before = locked('embargo', { p1: [sell('moule'), sell('crevette')] }, 'moule');
    const voted = all(before, 'moule');
    expect(voted.phase).toBe('voteResult');
    expect(voted.vote!.outcome!.text).toContain('annulées');
    const s = engine.advance(voted, calm);
    expect(s.phase).toBe('reveal');
    expect(p1(s).basins[1].live).toEqual({ nature: 6 }); // rien n'est parti
    expect(p1(s).notes.map((n) => n.text).join()).toContain('Vente annulée');
    const stalls = s.steps.flatMap((x) => (x.k === 'market' ? [x.species] : []));
    expect(stalls).toEqual(['crevette']);
    expect(s.steps.find((x) => x.k === 'pledge')).toMatchObject({ species: 'moule', kept: true, sold: ['moule', 'crevette'] });
  });

  it('référendum : la trêve annule les coups bas déjà lancés, sans les faire payer', () => {
    const before = locked('referendum', { p1: [trick, idle] });
    const truce = { ...before, vote: { ...before.vote!, options: [{ id: 'paix', label: '' }, { id: 'jungle', label: '' }] } };
    const cash = p1(truce).cash;
    const s = engine.advance(all(truce, 'paix'), calm);
    expect(s.steps.some((x) => x.k === 'trick')).toBe(false);
    expect(p1(s).cash).toBe(cash);
    expect(p1(s).notes.map((n) => n.text).join()).toContain('annulé par la trêve');
  });

  it('référendum : une loi sur les prix s’applique aux ventes déjà décidées, et l’argent tombe tout de suite', () => {
    const before = locked('referendum', { p1: [sell('crevette'), idle] });
    const market = { ...before, vote: { ...before.vote!, options: [{ id: 'marche', label: '' }, { id: 'prime', label: '' }] } };
    const plain = engine.advance(all(market, 'prime'), calm);
    const boosted = engine.advance(all(market, 'marche'), calm);
    const revenue = (s: GameState) => s.steps.flatMap((x) => (x.k === 'market' ? x.rows : [])).find((r) => r.id === 'p1')!.revenue;
    expect(revenue(boosted)).toBe(Math.round(revenue(plain) * 1.5));
    expect(p1(all(market, 'prime')).cash).toBe(p1(market).cash + 20); // dès le résultat du vote
  });

  it('président : son décret vise les ventes déjà faites', () => {
    const before = locked('president', { p1: [sell('crevette'), idle] });
    const elected = all(before, 'p2');
    expect(elected.phase).toBe('decree');
    const s = engine.advance(engine.signDecree(elected, 'p2', 'flat', calm), calm);
    const tax = s.steps.find((x) => x.k === 'tax');
    expect(tax).toMatchObject({ k: 'tax', title: expect.stringContaining('10 %') });
  });

  it('un seul choix fait, puis rendu impossible par le vote : la manche se joue quand même', () => {
    const truce = locked('referendum', { p1: [trick], p2: [sell('crevette')] });
    const law = { ...truce, vote: { ...truce.vote!, options: [{ id: 'paix', label: '' }, { id: 'jungle', label: '' }] } };
    expect(engine.advance(all(law, 'paix'), calm).phase).toBe('reveal');
    const embargo = locked('embargo', { p1: [sell('moule')], p2: [sell('crevette')] });
    const s = engine.advance(all(embargo, 'moule'), calm);
    expect(s.phase).toBe('reveal');
    expect(p1(s).basins[1].live.nature).toBeGreaterThanOrEqual(6); // rien n'est parti, et son cousin a élevé à sa place
  });

  it('une manche sans vote enchaîne directement sur les révélations', () => {
    let s: GameState = { ...managing(4), phase: 'jt', ready: [] };
    s = engine.advance(s, calm);
    expect(engine.advance(s, calm).phase).toBe('reveal');
  });
});
