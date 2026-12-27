// Affiche des événements au hasard, pour relire le ton. Usage : npx tsx scripts/phrases.ts [nombre]
import { allCombinations, compose } from '../src/content/generator';
import { describe } from '../src/content/labels';
import { shuffle } from '../src/engine/core';

const all = allCombinations();
console.log(`${all.length} combinaisons`);
for (const { source, target, kind } of shuffle(all, Math.random).slice(0, Number(process.argv[2] ?? 20))) {
  const event = compose(source, target, kind);
  console.log(`\n${event.icon} ${event.title}\n   ${event.body}\n   → ${event.effects.map(describe).join(' / ')}`);
}
