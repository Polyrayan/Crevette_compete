// Des tables maltraitées : messages absurdes, coupures, retours, rechargements de l'hôte. La partie doit toujours aller au bout.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AVATARS } from '../src/content/avatars';
import { SPECIES, total } from '../src/content/labels';
import * as engine from '../src/engine';
import type { GameState } from '../src/engine/types';
import type { FromHost } from '../src/net/messages';
import { Room, stepOf } from '../src/net/room';
import { seeded } from './helpers';

const GAMES = Number(process.env.FUZZ ?? 60);
type Rng = () => number;
const one = <T,>(list: readonly T[], rng: Rng): T => list[Math.floor(rng() * list.length)];
const JUNK: unknown[] = [null, undefined, 0, -1, NaN, 1e99, '', '__proto__', 'constructor', [], {}, [[]], { k: 'sell' }, { toString: 1 }, true, 'p1', 'x'.repeat(5000), '💥'];

function randomAction(state: GameState, rng: Rng): unknown {
  const species = one(SPECIES, rng); const quality = one(['bio', 'normal', 'toxique', 'eau'], rng); const level = one([0, 1, 2, 3], rng);
  const counts = Object.fromEntries(['rose', 'bleue', 'noire', 'doree', 'albinos', 'nature', '__proto__'].map((c) => [c, one([0, 1, 3, 999, -4, 1.5, '2'], rng)]));
  return one([{ k: 'raise', species }, { k: 'space', species }, { k: 'water', species, quality }, { k: 'unlock', species, quality }, { k: 'transform', species, quality, level }, { k: 'sell', species, quality, level, counts },
    { k: 'trick', trick: one(['poison', 'espion', 'vol', 'avis', 'sabotage', 'fraude', 'bombe'], rng), target: one(state.players, rng)?.id }, one(JUNK, rng)], rng);
}
function randomMessage(state: GameState, rng: Rng): unknown {
  const value = one(JUNK, rng);
  return one<unknown>([value, { t: value }, { t: 'ready' }, { t: 'ready' }, { t: 'water', quality: one(['bio', 'normal', 'toxique', value], rng) }, { t: 'avatar', avatar: one([one(AVATARS, rng).id, value], rng) },
    { t: 'plan', plan: [randomAction(state, rng), randomAction(state, rng)] }, { t: 'plan', plan: [randomAction(state, rng)] }, { t: 'plan', plan: value }, { t: 'vote', option: one([...(state.vote?.options.map((o) => o.id) ?? []), value], rng) },
    { t: 'decree', choice: one(['none', 'heavy', 'flat', value], rng) }, { t: 'aid', onTime: value }, { t: 'investigate', caseId: one([...state.cases.map((c) => c.id), value], rng) },
    { t: 'announce', species: one<unknown>([...SPECIES, null, value], rng) }, { t: 'announce', species: one<unknown>([...SPECIES, null], rng) }, { t: 'join', name: value, token: value }, { t: 'watch' }, { t: 'kick', id: value }, { t: 'settings', rounds: value, pace: value }, { t: 'pause' }, { t: 'resume' }, { t: 'bot' }, { t: 'start' }], rng);
}
function check(state: GameState): void {
  for (const p of state.players) {
    if (!Number.isInteger(p.cash) || p.cash < 0) throw new Error(`caisse ${p.cash}`);
    for (const b of p.basins) if (total(b.live) > b.capacity || !Object.values(b.live).every((n) => Number.isInteger(n) && n! >= 0)) throw new Error(`bassin ${JSON.stringify(b)}`);
    for (const l of p.fridge) if (!Object.values(l.counts).every((n) => Number.isInteger(n) && n! >= 0)) throw new Error(`frigo ${JSON.stringify(l)}`);
  }
}
/** Aucun texte cassé ne doit atteindre un écran. */
const BROKEN = /undefined|NaN|\[object|\$\{|Infinity/;
function readable(message: FromHost): void {
  const text = JSON.stringify(message);
  if (BROKEN.test(text)) throw new Error(`texte cassé : ${text.match(/.{60}(undefined|NaN|\[object|\$\{|Infinity).{40}/)?.[0]}`);
}

function wildGame(seed: number): void {
  const rng = seeded(seed); const clock = { now: 1000 }; let tokens = 0;
  const known: Record<string, string> = {}; // connexion -> jeton
  const options = { now: () => clock.now, rng: seeded(seed + 1), newToken: () => `jeton${(tokens += 1)}`, send: (conn: string, m: FromHost) => { readable(m); if (m.t === 'welcome') known[conn] = m.token; } };
  let room = new Room(options);
  let host = 'h'; let wires = 0;
  room.receive(host, { t: 'join', name: 'Hôte' });
  const people = 1 + Math.floor(rng() * 7);
  let guests = Array.from({ length: people }, (_, i) => { const conn = `g${i}`; room.receive(conn, { t: 'join', name: `Invité ${i}` }); return { conn, token: known[conn], on: true }; });
  while (room.state.players.length < Math.max(4, Math.floor(rng() * 13))) room.receive(host, { t: 'bot' });
  room.receive(host, { t: 'settings', rounds: rng() < 0.5 ? 5 : 8, pace: 'normal' });
  room.receive(host, { t: 'start' });
  expect(room.state.phase).toBe('setup');
  for (let i = 0; room.state.phase !== 'end'; i += 1) {
    if (i > 40_000) throw new Error(`partie bloquée en ${stepOf(room.state)}`);
    clock.now += 100 + rng() * 1500;
    room.tick();
    const roll = rng();
    const guest = one(guests, rng);
    if (roll < 0.5 && guest.on) room.receive(guest.conn, randomMessage(room.state, rng));
    else if (roll < 0.6) room.receive(host, one<unknown>([randomMessage(room.state, rng), { t: 'ready' }, { t: 'skip', step: stepOf(room.state) }], rng));
    else if (roll < 0.63) { // coupure ou retour
      if (guest.on) { room.disconnected(guest.conn); guest.on = false; } else { guest.conn = `w${(wires += 1)}`; room.receive(guest.conn, { t: 'join', token: guest.token }); guest.on = true; }
    } else if (roll < 0.635) { // l'hôte recharge sa page
      room = new Room(options, JSON.parse(JSON.stringify(room.snapshot())));
      host = `hote${(wires += 1)}`;
      room.receive(host, { t: 'join', token: known.h });
      guests = guests.map((g) => ({ ...g, on: false }));
      room.receive(host, { t: 'resume' });
    }
    if (room.state.paused !== null && rng() < 0.5) room.receive(host, { t: 'resume' });
    check(room.state);
  }
  expect(room.state.final).toHaveLength(room.state.players.length);
  room.receive(host, { t: 'replay' });
  expect(room.state.phase).toBe('lobby');
}

describe('tables maltraitées', () => {
  afterEach(() => vi.restoreAllMocks());

  it(`${GAMES} parties chaotiques vont au bout sans une seule panne`, () => {
    const faults = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (let seed = Number(process.env.FUZZ_FROM ?? 1); seed <= GAMES; seed += 1) {
      try { wildGame(seed * 7919); } catch (error) { throw new Error(`graine ${seed} : ${(error as Error).message}`, { cause: error }); }
      // Les filets de sécurité n'ont pas eu à servir.
      if (faults.mock.calls.length) throw new Error(`graine ${seed} : ${faults.mock.calls.map((call) => `${call[0]} ${(call[1] as Error)?.stack ?? call[1]}`).join('\n').slice(0, 1500)}`);
    }
  }, 120_000);

  it.each(['setup', 'jt', 'manage', 'recap'] as const)('une étape impossible à calculer (%s) est abandonnée au lieu de figer la table', (phase) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const clock = { now: 1000 }; const notes: FromHost[] = []; let broken = false; const luck = seeded(3);
    const room = new Room({ now: () => clock.now, rng: () => { if (broken) throw new Error('panne'); return luck(); }, newToken: () => 'j', send: (_, m) => notes.push(m) });
    room.receive('h', { t: 'join', name: 'Hôte' });
    for (let i = 0; i < 3; i += 1) room.receive('h', { t: 'bot' });
    room.receive('h', { t: 'start' });
    while (room.state.phase !== phase) { clock.now += 1000; room.tick(); }
    const before = stepOf(room.state);
    // Un état abîmé : la suite ne peut pas être calculée tant qu'il est là.
    room.state = { ...room.state, plans: { p1: [null as never] }, nextOrder: 'licorne' as never, nextEvent: { effects: null } as never, voteKinds: ['bidon' as never] };
    for (let i = 0; i < 400 && room.state.phase !== 'end'; i += 1) { clock.now += 1000; room.tick(); if (room.state.phase === 'manage') expect(room.state.event).not.toBeNull(); } // l'écran de jeu en a besoin
    expect(stepOf(room.state)).not.toBe(before);
    broken = true; for (let i = 0; i < 3; i += 1) { clock.now += 200_000; expect(() => room.tick()).not.toThrow(); }
    broken = false;
    for (let i = 0; i < 4000 && room.state.phase !== 'end'; i += 1) { clock.now += 1000; room.tick(); }
    expect(room.state.phase).toBe('end');
  });

  it('garde à table un téléphone endormi quand on rejoue, et explique à qui revient trop vite', () => {
    const inbox: Record<string, FromHost[]> = {}; let n = 0;
    const room = new Room({ now: () => 0, rng: seeded(1), newToken: () => `j${(n += 1)}`, send: (conn, m) => (inbox[conn] ??= []).push(m) });
    room.receive('h', { t: 'join', name: 'Hôte' }); room.receive('a', { t: 'join', name: 'Léa' });
    room.receive('h', { t: 'bot' }); room.receive('h', { t: 'bot' }); room.receive('h', { t: 'start' });
    room.receive('b', { t: 'join', name: 'léa' });
    expect(inbox.b.at(-1)).toMatchObject({ t: 'refused', message: expect.stringContaining('réessaie dans dix secondes') });
    room.disconnected('a');
    room.receive('h', { t: 'replay' }); room.receive('h', { t: 'start' });
    room.receive('c', { t: 'join', token: 'j2' });
    expect(inbox.c.at(-1)).toMatchObject({ t: 'view', view: { you: 'p2', phase: 'setup' } });
  });

  it('propose toujours un choix mystère, et jamais d’interdiction tirée au sort le dernier soir', () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const rng = seeded(seed); let s = engine.createGame();
      for (let i = 0; i < 4; i += 1) s = engine.addPlayer(s, { name: `J${i}` });
      s = engine.startGame({ ...s, rounds: 5 }, { now: 0, rng });
      expect(s.voteKinds.slice(0, 2).some((k) => k === 'jt' || k === 'referendum')).toBe(true);
      expect(['embargo', 'trial']).not.toContain(s.voteKinds[0]);
      while (!(s.phase === 'jt' && s.round === s.rounds)) s = engine.advance(s, { now: 0, rng });
      if (!s.event!.id.startsWith('mystere')) expect(s.event!.effects.some((e) => e.k === 'ban')).toBe(false);
    }
  });
});
