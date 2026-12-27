// Simulation de parties entre robots, pour régler src/config.ts.
// Usage : npm run simulate -- [parties] [manches] [tailles de table, ex. 4,7,12]
import { botMove, STYLES } from '../src/bots/bot';
import * as engine from '../src/engine';
import type { GameState, StatKey } from '../src/engine/types';

const GAMES = Number(process.argv[2] ?? 300);
const ROUNDS = Number(process.argv[3] ?? 8);
const names = Object.keys(STYLES);

function play(count: number, offset: number) {
  const ctx = { now: 0, rng: Math.random };
  let s: GameState = engine.setSettings(engine.createGame(), { rounds: ROUNDS });
  for (let i = 0; i < count; i += 1) s = engine.addPlayer(s, { name: `Bot ${i}`, bot: true });
  s = engine.startGame(s, ctx);
  const style = Object.fromEntries(s.players.map((p, i) => [p.id, names[(i + offset) % names.length]]));
  let seconds = 0; let actions: Record<string, number> = {}; const curve: number[] = []; let ahead: string[] = []; const leaders: string[] = [];
  while (s.phase !== 'end') {
    if (s.phase === 'manage' && s.round === s.rounds) ahead = [...s.players].sort((a, b) => engine.wealth(b) - engine.wealth(a)).map((p) => p.id);
    if (s.phase === 'manage' && s.players.every((p) => !(p.id in s.plans))) leaders.push([...s.players].sort((a, b) => engine.wealth(b) - engine.wealth(a))[0].id);
    if (s.phase === 'manage' && s.players.every((p) => !(p.id in s.plans))) curve.push(s.players.reduce((n, p) => n + engine.wealth(p), 0) / count);
    for (const p of s.players) {
      if (engine.hasAnswered(s, p.id)) continue;
      const move = botMove(engine.viewFor(s, p.id, 0), Math.random, STYLES[style[p.id]]) as { t: string } & Record<string, never> | null;
      if (!move) continue;
      if (move.t === 'water') s = engine.chooseWater(s, p.id, move.quality);
      if (move.t === 'plan') { s = engine.setPlan(s, p.id, move.plan); for (const a of s.plans[p.id]) actions = { ...actions, [a.k]: (actions[a.k] ?? 0) + 1 }; }
      if (move.t === 'vote') s = engine.castVote(s, p.id, move.option);
      if (move.t === 'decree') { s = engine.signDecree(s, p.id, move.choice, ctx); break; }
    }
    seconds += (s.duration ?? 0) / 1000;
    s = engine.advance(s, ctx);
  }
  return { s, style, seconds, actions, curve, ahead, leaders };
}

for (const count of (process.argv[4] ?? '4,7,12').split(',').map(Number)) {
  const sum = Object.fromEntries(names.map((n) => [n, { money: 0, wins: 0, n: 0 }]));
  let seconds = 0; let gap = 0; const actions: Record<string, number> = {}; const curve: number[] = []; const stats: Partial<Record<StatKey, number>> = {}; let revenueLast = 0; let leaderWins = 0; let fromBehind = 0; let changes = 0; let midWins = 0;
  for (let g = 0; g < GAMES; g += 1) {
    const game = play(count, g);
    seconds += game.seconds;
    const rows = game.s.final!;
    gap += rows[0].total / Math.max(1, rows[Math.floor(rows.length / 2)].total);
    revenueLast += rows[0].total;
    const place = game.ahead.indexOf(rows[0].id);
    const path = [...game.leaders, rows[0].id];
    changes += path.filter((id, i) => i > 0 && id !== path[i - 1]).length; midWins += Number(game.leaders[Math.floor(ROUNDS / 2)] === rows[0].id);
    leaderWins += Number(place === 0); fromBehind += Number(place >= count / 2);
    for (const r of rows) { const t = sum[game.style[r.id]]; t.money += r.total; t.n += 1; if (r.rank === 1) t.wins += 1; }
    for (const [k, n] of Object.entries(game.actions)) actions[k] = (actions[k] ?? 0) + n / GAMES / count;
    game.curve.forEach((n, i) => { curve[i] = (curve[i] ?? 0) + n / GAMES; });
    for (const p of game.s.players) for (const [k, n] of Object.entries(p.stats)) stats[k as StatKey] = (stats[k as StatKey] ?? 0) + n / GAMES / count;
  }
  console.log(`\n== ${count} joueurs, ${ROUNDS} manches, ${GAMES} parties. Durée maximale ${(seconds / GAMES / 60).toFixed(1)} min. Gagnant ${Math.round(revenueLast / GAMES)} €, soit ${(gap / GAMES).toFixed(1)} x la médiane`);
  for (const n of names) if (sum[n].n) console.log(`  ${STYLES[n].name.padEnd(12)} ${String(Math.round(sum[n].money / sum[n].n)).padStart(5)} €   victoires ${(100 * sum[n].wins / sum[n].n).toFixed(0).padStart(3)} % (neutre : ${(100 / count).toFixed(0)} %)`);
  console.log(`  suspense : le premier avant la dernière manche gagne ${Math.round(100 * leaderWins / GAMES)} % du temps ; un joueur de la seconde moitié gagne ${Math.round(100 * fromBehind / GAMES)} %`);
  console.log(`  rebondissements : ${(changes / GAMES).toFixed(1)} changements de leader par partie ; le leader de la mi-partie gagne ${Math.round(100 * midWins / GAMES)} % du temps`);
  console.log('  actions/joueur :', Object.entries(actions).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', '));
  console.log('  fortune moyenne :', curve.map(Math.round).join(' → '));
  console.log('  stats/joueur :', Object.entries(stats).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', '));
}
