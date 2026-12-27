import { describe, expect, it } from 'vitest';
import { LESSONS, RIVALS } from '../src/content/lesson';
import { AVATARS } from '../src/content/avatars';
import * as engine from '../src/engine';
import { nextLesson, startLesson, strayed } from '../src/engine/lesson';
import type { Action, GameState, Trick } from '../src/engine/types';
import { TRICKS } from '../src/content/labels';

const raise: Action = { k: 'raise', species: 'crevette' };
const cook: Action = { k: 'transform', species: 'crevette', quality: 'normal', level: 0 };
const play = (s: GameState, plan: Action[]) => {
  expect(strayed(s.round, plan)).toBe(-1);
  let after: GameState | null = nextLesson(engine.setPlan(s, 'p1', plan));
  const kinds: string[] = [];
  while (after?.phase === 'reveal') { kinds.push(after.steps[after.step].k); after = nextLesson(after); }
  return { after, kinds };
};
const dish = (s: GameState): Action => ({ k: 'sell', species: 'crevette', quality: 'normal', level: 1, counts: s.players[0].fridge[0].counts });

describe('tutoriel jouable', () => {
  it('se joue en entier avec chaque coup bas, sur chaque voisin', () => {
    for (const trick of (Object.keys(TRICKS) as Trick[])) for (const target of ['p2', 'p3', 'p4']) {
      const one = play(startLesson({ name: 'Léa', avatar: 'mayo' }), [raise, cook]);
      expect(one.kinds).toEqual(['market']);
      const cash = one.after!.players[0].cash;
      const two = play(one.after!, [dish(one.after!), raise]);
      expect(two.kinds).toEqual(['market']);
      expect(two.after!.players[0].cash).toBeGreaterThan(cash + 1000); // le jackpot promis par le guide
      const three = play(two.after!, [{ k: 'trick', trick, target }, raise]);
      expect(three.kinds).toEqual(expect.arrayContaining(['market', 'trick']));
      expect(three.after).toBeNull();
    }
  });
  it('repère ce qui ne suit pas la consigne', () => {
    expect(strayed(1, [cook])).toBe(0);
    expect(strayed(1, [raise, raise])).toBe(1);
    expect(strayed(2, [{ k: 'sell', species: 'crevette', quality: 'normal', level: 0, counts: { rose: 1 } }])).toBe(0);
    expect(strayed(3, [])).toBe(-1);
  });
  it('accepte n’importe quel pseudo et n’importe quelle crevette', () => {
    for (const name of ['', '   ', '<>', 'Tata Suzanne', 'Zoé']) for (const { id } of AVATARS) {
      const s = startLesson({ name, avatar: id });
      expect(s.players).toHaveLength(4);
      expect(new Set(s.players.map((p) => p.avatar)).size).toBe(4);
      expect(Object.keys(s.plans)).toHaveLength(RIVALS.length);
    }
    expect(startLesson({ name: 'Zoé', avatar: 'inconnu' }).players[0].name).toBe('Zoé');
    expect(LESSONS).toHaveLength(3);
  });
});
