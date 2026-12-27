import { describe, expect, it } from 'vitest';
import { compose, SOURCES } from '../src/content/generator';
import { SCRIPTED } from '../src/content/scripted';
import { COLOR_ASK, LAW_DUELS, LAW_FATES, MYSTERY, NEWS_DUELS, NEWS_FATES, SPECIES_ASK } from '../src/content/duels';
import { describe as rule } from '../src/content/labels';
import { LAWS } from '../src/content/votes';
import * as engine from '../src/engine';
import { newBasin } from '../src/engine/core';
import { drawHeadlines, drawLaws, overlap } from '../src/engine/duels';
import { drawEvent } from '../src/engine/news';
import type { GameState, VoteKind } from '../src/engine/types';
import { ctxOf, managing } from './helpers';

/** Passe du bilan à la manche demandée, puis jusqu'au vote voulu : il s'ouvre après le JT et les choix secrets. */
const opening = (kind: VoteKind, seed: number, round = 5, change: (s: GameState) => void = () => {}) => {
  const ctx = ctxOf(seed);
  let s = engine.advance(managing(6, (d) => { d.phase = 'recap'; d.rounds = 8; d.round = round - 1; d.voteKinds = [kind]; d.nextEvent = null; change(d); }), ctx);
  expect([s.phase, s.voteSoon, engine.boardFor(s, 0).voteSoon]).toEqual(['jt', kind, kind]);
  s = engine.advance(s, ctx);
  expect([s.phase, s.vote]).toEqual(['manage', null]);
  s = engine.advance(s, ctx);
  expect([s.phase, s.voteSoon]).toEqual(['vote', null]);
  return s;
};
const elect = (s: GameState, option: string, seed = 1) => {
  for (const p of s.players) s = engine.castVote(s, p.id, option);
  return engine.advance(s, ctxOf(seed));
};
const seeds = Array.from({ length: 60 }, (_, i) => i + 1);

describe('duels soumis au vote', () => {
  it('ne cite que des unes et des lois qui existent, toujours différentes', () => {
    for (const { ids } of NEWS_DUELS) {
      const [a, b] = ids.map((id) => SCRIPTED.find((e) => e.id === id)!);
      expect(a && b && !a.chained && !b.chained).toBe(true);
      expect(a.effects.map(rule)).not.toEqual(b.effects.map(rule));
    }
    for (const { ids } of LAW_DUELS) {
      const [a, b] = ids.map((id) => LAWS.find((l) => l.id === id)!);
      expect(a.effects.map(rule)).not.toEqual(b.effects.map(rule));
    }
    expect(new Set(LAW_DUELS.flatMap((d) => d.ids)).size).toBe(LAWS.length); // aucune loi oubliée
  });

  it('propose deux effets différents et un mystère, quelle que soit la manche', () => {
    for (const kind of ['jt', 'referendum'] as const) for (const round of [2, 5, 7]) for (const seed of seeds) {
      const s = opening(kind, seed, round, (d) => { if (seed % 2) d.players.slice(0, 3).forEach((p) => p.basins.push(newBasin('moule', 'normal', ctxOf().rng))); });
      const { options, ask } = s.vote!;
      expect(ask).toMatch(/\?$/);
      expect(options).toHaveLength(3);
      expect(options[0].sub).not.toBe(options[1].sub);
      expect(options[2]).toMatchObject({ id: MYSTERY, mystery: true });
    }
  });

  it('à la dernière manche, ne propose ni naissances ni histoire sans suite', () => {
    for (const kind of ['jt', 'referendum'] as const) for (const seed of seeds) {
      const s = opening(kind, seed, 5, (d) => { d.rounds = 5; });
      expect(s.vote!.options.slice(0, 2).map((o) => o.sub).join()).not.toContain('Naissances');
      for (const e of s.vote!.events ?? []) expect(e.next).toBeUndefined();
    }
  });

  it('oppose des espèces et des couleurs que plusieurs joueurs possèdent', () => {
    const asked = new Set<string>();
    for (const seed of seeds) {
      const s = opening('jt', seed, 5, (d) => { d.nextOrder = null; d.colorQueue = ['rose', 'bleue', 'noire', 'doree', 'albinos']; d.players.forEach((p, i) => { p.basins[0].live = { doree: 5, albinos: 5 }; if (i < 3) p.basins.push(newBasin('moule', 'normal', ctxOf().rng)); if (!i) p.basins.push(newBasin('huitre', 'normal', ctxOf().rng)); }); });
      const { ask, events } = s.vote!;
      asked.add(ask!);
      const aims = events!.flatMap((e) => e.effects.map((x) => ('on' in x ? Object.values(x.on)[0] : '')));
      if (ask === COLOR_ASK) expect(aims.sort()).toEqual(['albinos', 'doree']);
      if (ask === SPECIES_ASK) expect(aims.sort()).toEqual(['crevette', 'moule']);
    }
    expect(asked).toContain(COLOR_ASK);
    expect(asked).toContain(SPECIES_ASK);
  });

  it('écarte ce que la commande ou le JT rendrait inutile', () => {
    for (const seed of seeds) {
      const s = managing(6, (d) => { d.rounds = 8; d.round = 5; d.effects = [{ k: 'order', species: 'moule' }, ...NEWS_FATES.good[1].effects]; for (const p of d.players) p.basins.push(newBasin('moule', 'normal', ctxOf().rng), newBasin('huitre', 'normal', ctxOf().rng)); });
      expect(JSON.stringify(drawHeadlines(s, ctxOf(seed)).options.map((e) => e.effects))).not.toContain('moule');
      expect(drawLaws(s, ctxOf(seed)).options.some((law) => overlap(law.effects, s.effects))).toBe(false);
    }
  });

  it('garde le JT du lendemain même un soir de flash, sans jamais proposer la même nouvelle', () => {
    for (const seed of seeds) {
      const s = opening('jt', seed, 5);
      expect(s.nextEvent).not.toBeNull();
      expect(s.vote!.events!.map((e) => e.id)).not.toContain(s.nextEvent!.id);
      for (const e of s.vote!.events!) { expect(e.next).toBeUndefined(); expect(e.hint).toBeUndefined(); expect(s.usedEvents).not.toContain(e.id); }
    }
    const eve = managing(6, (d) => { d.rounds = 8; d.round = 3; d.voteKinds = ['jt']; });
    expect(drawEvent(eve, 4, ctxOf()).id).toBeTruthy();
  });
});

describe('choix mystère', () => {
  it('peut tourner bien ou mal, et tombe aussitôt sur la manche en cours', () => {
    const seen = new Set<string>();
    for (const seed of seeds) {
      const s = elect(opening('jt', seed), MYSTERY, seed);
      const { title, text, mood } = s.vote!.outcome!;
      expect([s.phase, title]).toEqual(['voteResult', mood === 'good' ? 'Enveloppe : miracle !' : 'Enveloppe : catastrophe !']);
      const fate = NEWS_FATES[mood as 'good' | 'bad'].find((e) => text.includes(e.title))!;
      seen.add(fate.id);
      expect(s.effects.slice(-fate.effects.length)).toEqual(fate.effects);
      expect(s.usedEvents).toContain(fate.id);
      expect(engine.advance(s, ctxOf()).phase).toBe('reveal');
    }
    for (const side of [NEWS_FATES.good, NEWS_FATES.bad]) expect(side.some((e) => seen.has(e.id))).toBe(true);
  });
  it('applique la loi illisible et dit si c’était une bonne idée', () => {
    const moods = new Set<string>();
    for (const seed of seeds) {
      const s = elect(opening('referendum', seed), MYSTERY, seed);
      const { mood, text } = s.vote!.outcome!;
      const law = LAW_FATES[mood as 'good' | 'bad'].find((l) => text.includes(l.label))!;
      expect(s.effects.slice(-law.effects.length)).toEqual(law.effects);
      moods.add(mood);
    }
    expect([...moods].sort()).toEqual(['bad', 'good']);
  });
  it('n’est jamais choisi quand personne ne vote', () => {
    const s = opening('jt', 3);
    const quiet = engine.advance(s, ctxOf());
    expect(quiet.vote!.outcome!.title).toBe('Pas de flash');
    expect(quiet.effects).toEqual(s.effects);
    const flash = elect(s, '0');
    expect(flash.effects.slice(-s.vote!.events![0].effects.length)).toEqual(s.vote!.events![0].effects);
    expect(flash.vote!.outcome).toMatchObject({ title: 'Flash spécial !', text: expect.stringContaining(s.vote!.events![0].title) });
  });
});

it('compose un texte complet même quand la cible est fabriquée à la main', () => {
  for (const source of SOURCES) for (const target of [{ color: 'bleue' }, { species: 'crevette' }, { species: 'moule' }] as const) expect(compose(source, { ...target }, 'x2').body).not.toMatch(/undefined/);
});
