// Les frigos de la baie : ce qui est cuisiné et pas encore vendu, sans dire chez qui.
import { capital, levelWord, SPECIES, SPECIES_LABEL, total } from '../content/labels';
import type { PantryRow, Species, View } from '../engine/types';
import { Creature } from './art';

const people = (n: number): string => `${n} joueur${n > 1 ? 's' : ''}`;
const owns = (view: View, { species, level }: PantryRow): boolean => Boolean(view.me?.fridge.some((l) => l.species === species && l.level === level && total(l.counts) > 0));

/** Liste publique. Sur un téléphone, le joueur reconnaît en plus ce qui est à lui. */
export function Fridges({ view, empty = false }: { view: View; empty?: boolean }) {
  const { pantry } = view;
  if (!pantry.length && !empty) return null;
  return (
    <section class="fridges">
      <h2>Dans les frigos</h2>
      {pantry.length ? (
        <ul>{SPECIES.filter((species) => pantry.some((r) => r.species === species)).map((species) => {
          const rows = pantry.filter((r) => r.species === species);
          return (
            <li key={species}>
              <Creature species={species} level={rows[0].level} size={40} /><b>{capital(SPECIES_LABEL[species].many)}</b>
              <span>{rows.map((r) => <em key={r.level} class={r.level === 2 ? 'luxe' : ''}>{r.level === 2 ? 'Luxe' : 'Cuisiné'} chez {r.holders}{owns(view, r) ? (r.holders === 1 ? ' : toi' : ', dont toi') : ''}</em>)}</span>
            </li>
          );
        })}</ul>
      ) : <p>Vides. Personne n’a de plat en réserve.</p>}
    </section>
  );
}

/** Au moment de vendre : qui pourrait venir sur le même étal ? */
export function RivalStock({ view, species }: { view: View; species: Species }) {
  const rivals = view.pantry.filter((r) => r.species === species).map((r) => ({ ...r, holders: r.holders - Number(owns(view, r)) })).filter((r) => r.holders > 0);
  if (!rivals.length) return null;
  return <p class="tip rivals">Aussi au frigo : {rivals.map((r) => `${levelWord(r.level, species)} chez ${people(r.holders)}`).join(', ')}</p>;
}
