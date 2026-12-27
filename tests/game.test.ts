import { describe, expect, it } from 'vitest';
import { Room, stepOf } from '../src/net/room';
import { total } from '../src/content/labels';
import type { FromHost } from '../src/net/messages';
import { seeded } from './helpers';

function table(seed = 1, snapshot?: ReturnType<Room['snapshot']>) {
  const clock = { now: 1000 };
  const inbox: Record<string, FromHost[]> = {};
  let token = 0;
  const room = new Room({ now: () => clock.now, rng: seeded(seed), newToken: () => `jeton${(token += 1)}`, send: (conn, m) => (inbox[conn] ??= []).push(m) }, snapshot);
  const last = (conn: string) => inbox[conn].at(-1)!;
  return { room, clock, inbox, last, say: (conn: string, m: object | null) => room.receive(conn, m) };
}
function withBots(seed: number, bots: number, rounds = 8) {
  const t = table(seed);
  t.say('h', { t: 'join', name: 'Hôte' });
  for (let i = 0; i < bots; i += 1) t.say('h', { t: 'bot' });
  t.say('h', { t: 'settings', rounds });
  t.say('h', { t: 'start' });
  return t;
}

describe('parties complètes', () => {
  it.each([[1, 3], [2, 6], [3, 11], [4, 4], [5, 8], [6, 3], [7, 5], [8, 11]])('se termine sans incohérence (graine %i, %i robots)', (seed, bots) => {
    const { room, clock } = withBots(seed, bots);
    const seen = new Set<string>(); const votes: string[] = [];
    for (let i = 0; room.state.phase !== 'end'; i += 1) {
      expect(i).toBeLessThan(20_000);
      const { state } = room;
      if (state.phase === 'jt' && !seen.has(`${state.round}`)) { seen.add(`${state.round}`); }
      if (state.vote && votes.length < state.round && !votes.includes(state.vote.kind)) votes.push(state.vote.kind);
      for (const p of state.players) {
        expect(p.cash).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(p.cash)).toBe(true);
        for (const b of p.basins) { expect(total(b.live)).toBeLessThanOrEqual(b.capacity); expect(Object.values(b.live).every((n) => n! > 0)).toBe(true); }
      }
      clock.now += 1000;
      room.tick();
    }
    const { final, usedEvents } = room.state;
    expect(votes).toHaveLength(3);
    expect(new Set(usedEvents).size).toBe(usedEvents.length);
    expect(usedEvents).toHaveLength(votes.includes('jt') ? 9 : 8); // un flash spécial ajoute une nouvelle
    expect(final!.every((r) => r.trophy.name)).toBe(true);
    expect(final!.map((r) => r.rank)).toEqual([...final!.map((r) => r.rank)].sort((a, b) => a - b));
    expect(clock.now / 60_000).toBeLessThan(30);
  });
});

describe('arbitre', () => {
  it('reconnaît un joueur par son jeton, puis par son pseudo', () => {
    const t = withBots(1, 0, 8);
    t.say('a', { t: 'join', name: 'Léa' });
    expect(t.last('a')).toMatchObject({ t: 'view' });
    const token = (t.inbox.a.find((m) => m.t === 'welcome') as { token: string }).token;
    t.say('b', { t: 'join', name: 'Léa' });
    expect(t.last('b')).toMatchObject({ t: 'refused' });
    t.say('c', { t: 'join', token });
    expect(t.last('a')).toMatchObject({ t: 'replaced' });
    t.room.disconnected('c');
    t.say('d', { t: 'join', name: 'léa' });
    expect(t.last('d')).toMatchObject({ t: 'view', view: { you: 'p2' } });
    expect(t.room.state.players).toHaveLength(2);
  });
  it('rend sa place au vrai joueur si quelqu’un a emprunté son pseudo', () => {
    const t = withBots(1, 0);
    t.say('a', { t: 'join', name: 'Léa' });
    const tokenOf = (conn: string) => (t.inbox[conn].find((m) => m.t === 'welcome') as { token: string }).token;
    t.room.disconnected('a');
    t.say('b', { t: 'join', name: 'Léa' });
    expect(tokenOf('b')).not.toBe(tokenOf('a'));
    expect(t.last('h')).toMatchObject({ t: 'note', message: 'Léa revient depuis un autre écran.' });
    t.say('c', { t: 'join', token: tokenOf('a') });
    expect(t.last('b')).toMatchObject({ t: 'replaced' });
    t.say('d', { t: 'join', name: 'Léa', token: tokenOf('b') });
    expect(t.last('d')).toMatchObject({ t: 'refused' });
  });
  it('encaisse des valeurs absurdes sans planter', () => {
    const t = withBots(1, 3);
    const weird = { toString: 1, valueOf: 1 };
    expect(() => { t.say('z', { t: 'join', name: weird }); t.say('h', { t: 'decree', choice: weird }); t.say('h', { t: 'plan', plan: [weird, weird] }); }).not.toThrow();
  });
  it('réserve les commandes à l’hôte et ignore le bruit', () => {
    const t = withBots(1, 0);
    t.say('a', { t: 'join', name: 'Léa' });
    for (const cmd of [{ t: 'start' }, { t: 'kick', id: 'p1' }, { t: 'skip', step: 'x' }, { t: 'bidon' }]) { t.say('a', cmd); expect(t.last('a').t).toBe('error'); }
    t.say('a', null);
    t.say('inconnu', { t: 'start' });
    expect(t.inbox.inconnu).toBeUndefined();
    t.say('h', { t: 'kick', id: 'p2' });
    expect(t.last('a').t).toBe('kicked');
    expect(t.room.state.players).toHaveLength(1);
  });
  it('n’avance qu’une fois sur un double appui', () => {
    const t = withBots(1, 3);
    const step = stepOf(t.room.state);
    t.say('h', { t: 'skip', step });
    const after = t.room.state.phase;
    t.say('h', { t: 'skip', step });
    expect(t.room.state.phase).toBe(after);
  });
  it('reprend après un rechargement de l’hôte, en pause', () => {
    const t = withBots(1, 3);
    const saved = JSON.parse(JSON.stringify(t.room.snapshot()));
    const back = table(2, saved);
    expect(back.room.state.paused).not.toBeNull();
    back.say('h', { t: 'join', token: 'jeton1' });
    expect(back.last('h')).toMatchObject({ t: 'view', view: { you: 'p1', paused: true } });
    back.say('h', { t: 'resume' });
    expect(back.room.state.paused).toBeNull();
  });
  it('rejoue avec les mêmes joueurs, sans les absents', () => {
    const t = withBots(1, 3);
    t.say('h', { t: 'replay' });
    expect(t.room.state.phase).toBe('lobby');
    expect(t.room.state.players).toHaveLength(4);
  });
  it('un départ en salon libère la place, en partie il la garde', () => {
    const t = withBots(1, 0);
    t.say('a', { t: 'join', name: 'Léa' });
    t.say('a', { t: 'leave' });
    expect(t.room.state.players).toHaveLength(1);
    t.say('b', { t: 'join', name: 'Tom' });
    t.say('h', { t: 'bot' }); t.say('h', { t: 'bot' });
    t.say('h', { t: 'start' });
    t.say('b', { t: 'leave' });
    expect(t.room.state.players.find((p) => p.name === 'Tom')).toMatchObject({ left: true, connected: false });
    t.say('h', { t: 'replay' });
    expect(t.room.state.players).toHaveLength(3);
  });
});

describe('télé', () => {
  it('regarde toute la partie sans prendre de place, voter ni retarder personne', () => {
    const t = withBots(1, 3, 5);
    t.say('tv', { t: 'watch' });
    expect(t.last('tv')).toMatchObject({ t: 'board', view: { phase: 'setup' } });
    expect(t.last('h')).toMatchObject({ t: 'note' });
    const before = t.room.state;
    for (const cmd of [{ t: 'join', name: 'Télé' }, { t: 'skip', step: stepOf(before) }, { t: 'vote', option: 'p1' }, { t: 'watch' }]) t.say('tv', cmd);
    expect(t.room.state).toBe(before);
    expect(before.players).toHaveLength(4);
    t.room.disconnected('tv');
    expect(t.room.state).toBe(before);
  });
  it('ne reçoit jamais les caisses, les stocks, les choix ni les coupables', () => {
    const t = withBots(4, 5, 5);
    t.say('tv', { t: 'watch' });
    const names = t.room.state.players.map((p) => p.name);
    for (let i = 0; t.room.state.phase !== 'end'; i += 1) { expect(i).toBeLessThan(20_000); t.clock.now += 1000; t.room.tick(); }
    const boards = t.inbox.tv.flatMap((m) => (m.t === 'board' ? [m.view] : []));
    expect(new Set(boards.map((b) => b.phase))).toContain('reveal');
    for (const board of boards) {
      for (const key of ['me', 'you', 'plan', 'myVote', 'plans', 'nextEvent']) expect(board).not.toHaveProperty(key);
      for (const p of board.players) expect(Object.keys(p).sort()).toEqual(['answered', 'avatar', 'bot', 'connected', 'id', 'name']);
      if (board.vote) expect(board.vote.ballots).toEqual({});
      if (board.phase !== 'end') { for (const c of board.cases) expect(c.solved || !('culprit' in c)).toBe(true); expect(board.final).toBeNull(); }
      if (board.phase === 'recap' && board.round === board.rounds) expect(board.podium).toBeNull();
    }
    expect(boards.at(-1)!.final).toHaveLength(names.length);
  });
  it('est prévenue quand la table ferme, et leur nombre est limité', () => {
    const t = withBots(1, 3);
    for (const id of ['a', 'b', 'c', 'd', 'e']) t.say(id, { t: 'watch' });
    expect(t.last('e')).toMatchObject({ t: 'refused' });
    t.room.close();
    expect(t.last('a')).toMatchObject({ t: 'closed' });
  });
});
