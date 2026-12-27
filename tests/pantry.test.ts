import { describe, expect, it } from 'vitest';
import * as engine from '../src/engine';
import { pantryOf } from '../src/engine/core';
import { calm, idle, managing } from './helpers';

const stocked = () => managing(4, (d) => {
  d.players[0].fridge = [{ species: 'moule', quality: 'normal', level: 2, counts: { nature: 9 } }, { species: 'moule', quality: 'bio', level: 2, counts: { nature: 4 } }];
  d.players[1].fridge = [{ species: 'moule', quality: 'normal', level: 2, counts: { nature: 1 } }, { species: 'huitre', quality: 'normal', level: 1, counts: { nature: 3 } }];
  d.players[2].fridge = [{ species: 'saumon', quality: 'normal', level: 1, counts: {} }];
});
const expected = [{ species: 'moule', level: 2, holders: 2 }, { species: 'huitre', level: 1, holders: 1 }];

describe('frigos de la baie', () => {
  it('compte les joueurs, pas les pièces, sans nommer personne', () => {
    const s = stocked();
    expect(pantryOf(s.players)).toEqual(expected);
    expect(engine.boardFor(s, 0).pantry).toEqual(expected);
    expect(engine.viewFor(s, 'p4', 0).pantry).toEqual(expected);
  });
  it('ne trahit ni un choix en cours ni la suite des révélations', () => {
    let s = managing(4, (d) => { d.rounds = 8; });
    const cook = { k: 'transform', species: 'crevette', quality: 'normal', level: 0 } as const;
    s = engine.setPlan(s, 'p1', [cook, idle]);
    expect(engine.viewFor(s, 'p2', 0).pantry).toEqual([]);
    for (const id of ['p2', 'p3', 'p4']) s = engine.setPlan(s, id, [idle, idle]);
    s = engine.advance(s, calm);
    expect(s.phase).toBe('reveal');
    expect(engine.boardFor(s, 0).pantry).toEqual([]);
    while (s.phase === 'reveal') s = engine.advance(s, calm);
    expect(engine.boardFor(s, 0).pantry).toEqual([{ species: 'crevette', level: 1, holders: 1 }]);
  });
});
