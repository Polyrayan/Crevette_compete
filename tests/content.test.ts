import { describe, expect, it } from 'vitest';
import { AVATARS } from '../src/content/avatars';
import { allCombinations, compose, EFFECT_KINDS, SOURCES, TARGETS } from '../src/content/generator';
import { COLORS, describe as rule } from '../src/content/labels';
import { SCRIPTED } from '../src/content/scripted';
import { FORMS, LAWS } from '../src/content/votes';

const clean = (text: string) => {
  expect(text).not.toMatch(/undefined|null|NaN|\{|\}| {2}|\[object/);
  expect(text.trim().length).toBeGreaterThan(3);
};

describe('banque d’événements', () => {
  it('respecte les minimums demandés', () => {
    expect(SOURCES.length).toBeGreaterThanOrEqual(20);
    expect(TARGETS.length).toBeGreaterThanOrEqual(12);
    expect(EFFECT_KINDS.length).toBeGreaterThanOrEqual(8);
    expect(SCRIPTED.length).toBeGreaterThanOrEqual(50);
    expect(AVATARS.length).toBe(12);
  });
  it('compose toutes les combinaisons sans trou ni faute de gabarit', () => {
    const all = allCombinations();
    expect(all.length).toBeGreaterThan(800);
    for (const { source, target, kind } of all) {
      const event = compose(source, target, kind);
      [event.title, event.body, ...event.effects.map(rule)].forEach(clean);
      expect(event.body).toMatch(/^[A-ZÀÉÎ«]/);
      expect(event.body).not.toMatch(/(?<!\p{L})(de les|à les|de le|à le) /u);
    }
  });
  it('a des identifiants uniques et des suites qui existent', () => {
    const ids = SCRIPTED.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const event of SCRIPTED) {
      if (event.next) expect(SCRIPTED.find((e) => e.id === event.next)?.chained).toBe(true);
      [event.title, event.body, ...event.effects.map(rule)].forEach(clean);
    }
  });
  it('traite toutes les couleurs de la même façon', () => {
    for (const color of COLORS) {
      expect(SCRIPTED.find((e) => e.id === `rumeur-${color}`)?.effects).toEqual([{ k: 'ban', on: { color } }]);
      expect(SCRIPTED.find((e) => e.id === `retour-${color}`)?.effects).toEqual([{ k: 'price', on: { color }, x: 2 }]);
    }
  });
  it('décrit chaque loi et chaque formulaire', () => {
    LAWS.forEach((law) => law.effects.map(rule).forEach(clean));
    FORMS.forEach((form) => { expect(form.questions).toHaveLength(3); form.questions.forEach((q) => expect(q.a).toHaveLength(2)); });
  });
});
