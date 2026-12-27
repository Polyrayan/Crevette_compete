// Dessins du jeu, en SVG écrit à la main : avatars, animaux, icônes d'action.
import type { ComponentChildren } from 'preact';
import { AVATARS, type Avatar } from '../content/avatars';
import { COLOR_LABEL } from '../content/labels';
import type { Species, Tint } from '../engine/types';

const INK = '#12284c';
function shade(hex: string, by: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(by < 0 ? c * (1 + by) : c + (255 - c) * by);
  return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

// --- Avatars : crevettes de face ---------------------------------------------

export type Mood = 'ok' | 'panic' | 'smug' | 'sleep';
const HATS: Record<NonNullable<Avatar['hat']>, string> = {
  marin: '<path d="M27 31q33-13 66 0l-4 9q-29-9-58 0z" fill="#fff"/><path d="M33 30q-7-20 27-21 34 1 27 21-27-9-54 0z" fill="#fff"/><path d="M28 34q32-11 64 0" fill="none" stroke="#2f6fb5" stroke-width="5"/><circle cx="60" cy="8" r="5" fill="#ff5a3c"/>',
  cire: '<path d="M16 41q44-26 88 0-10 4-20 0-24-10-48 0-10 4-20 0z" fill="#ffc93c"/><path d="M33 33q2-26 27-26t27 26q-27-11-54 0z" fill="#ffc93c"/><path d="M36 30q24-9 48 0" fill="none" stroke="#c98a10" stroke-width="3"/>',
  paille: '<ellipse cx="60" cy="34" rx="46" ry="9" fill="#f6dc96"/><path d="M35 32q0-24 25-24t25 24q-25 8-50 0z" fill="#f6dc96"/><path d="M35 27q25 9 50 0v6q-25 8-50 0z" fill="#e8503a" stroke-width="2"/>',
  toque: '<path d="M37 36V22q-14-3-9-14 5-9 15-5 7-8 17-8t17 8q10-4 15 5 5 11-9 14v14q-23-8-46 0z" fill="#fff"/><path d="M50 30V20m10 9V18m10 12V20" fill="none" stroke-width="2"/>',
  fleur: '<g transform="translate(84 25)"><g fill="#fff"><circle cx="0" cy="-9" r="7"/><circle cx="9" cy="-2" r="7"/><circle cx="5" cy="8" r="7"/><circle cx="-6" cy="8" r="7"/><circle cx="-9" cy="-2" r="7"/></g><circle r="6" fill="#ffc93c"/></g>',
};

function avatarMarkup({ color, hat, glasses, moustache, scarf }: Avatar, mood: Mood): string {
  const dark = shade(color, -0.22); const light = shade(color, 0.45);
  const tail = [[60, 86, 21], [68, 98, 17], [80, 105, 13], [92, 103, 10], [100, 95, 7.5]].reverse()
    .map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? color : dark}"/>`).join('');
  const pupil = mood === 'panic' ? 3 : 5;
  const eyes = mood === 'sleep'
    ? '<path d="M37 50q8 7 16 0M67 50q8 7 16 0" fill="none" stroke-width="4"/>'
    : `<circle cx="45" cy="49" r="11" fill="#fff"/><circle cx="75" cy="49" r="11" fill="#fff"/><g fill="${INK}" stroke="none"><circle cx="${mood === 'smug' ? 49 : 47}" cy="50" r="${pupil}"/><circle cx="${mood === 'smug' ? 79 : 73}" cy="50" r="${pupil}"/></g>
       ${mood === 'smug' ? `<path d="M33 44h24M63 44h24" stroke-width="5"/><path d="M34 38h22v8H34zM64 38h22v8H64z" fill="${color}" stroke="none"/>` : ''}`;
  const mouth = { ok: 'M52 68q8 7 16 0', panic: 'M53 72q7-9 14 0q-7 5-14 0', smug: 'M50 68q12 6 19-3', sleep: 'M56 69q4 4 8 0' }[mood];
  return `<g stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M48 24C40 6 22 2 6 12M72 24C80 6 98 2 114 12" fill="none"/>
    <path d="M103 90l14-9q3 10-6 13 6 6-1 13-8-3-9-12z" fill="${color}"/>${tail}
    <path d="M42 80q-14 2-17 13M46 88q-11 5-11 15M53 94q-7 6-5 14" fill="none"/>
    <path d="M60 17c25 0 36 17 34 36-2 21-17 34-34 34S28 74 26 53c-2-19 9-36 34-36z" fill="${color}"/>
    <path d="M54 19l6-11 6 11" fill="${dark}"/>
    <path d="M36 35q6-9 17-11" fill="none" stroke="${light}" stroke-width="5"/>
    <g fill="${dark}" stroke="none" opacity=".45"><ellipse cx="35" cy="65" rx="6" ry="4"/><ellipse cx="85" cy="65" rx="6" ry="4"/></g>
    ${eyes}
    ${glasses ? '<g fill="rgba(255,255,255,.28)" stroke-width="4"><circle cx="44" cy="49" r="15"/><circle cx="76" cy="49" r="15"/></g><path d="M59 47q1-2 2 0M29 46l-5-3M91 46l5-3" fill="none" stroke-width="4"/>' : ''}
    <path d="${mouth}" fill="${mood === 'panic' ? INK : 'none'}"/>
    ${moustache ? `<path d="M60 64c-6-6-18-4-24 5 9 4 19 4 24-2 5 6 15 6 24 2-6-9-18-11-24-5z" fill="${INK}" stroke-width="1"/>` : ''}
    ${scarf ? `<path d="M33 77q27 17 54 0l3 9q-30 17-60 0z" fill="${scarf}"/><path d="M44 88l-9 17 12 3 6-17z" fill="${scarf}"/>` : ''}
    ${hat ? HATS[hat] : ''}
  </g>`;
}
export const avatarOf = (id: string): Avatar => AVATARS.find((a) => a.id === id) ?? AVATARS[0];
export function Face({ id, mood = 'ok', size = 56 }: { id: string; mood?: Mood; size?: number | string }) {
  return <svg class="face" viewBox="0 -4 122 124" width={size} height={size} aria-hidden="true" dangerouslySetInnerHTML={{ __html: avatarMarkup(avatarOf(id), mood) }} />;
}

// --- Animaux de profil : utilisés dans le bassin et comme icônes ----------------

function shrimpMarkup(hex: string, mutant: boolean): string {
  const night = hex === COLOR_LABEL.noire.hex;
  const dark = shade(hex, night ? 0.22 : -0.2); const light = shade(hex, night ? 0.45 : 0.5);
  const rings = [[27, 53, 8], [36, 40, 11.5], [52, 31, 14.5], [70, 32, 16.5]]
    .map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${i % 2 ? hex : dark}"/>`).join('');
  return `<g stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
    <path d="M100 30C96 8 70 2 46 8M103 32c2-18-10-28-26-29" fill="none"/>
    <path d="M24 58L8 62q-1 8 7 8-3 7 5 9 8-6 9-17z" fill="${hex}"/>${mutant ? `<path d="M22 50L5 44q-3 7 4 10l14 3z" fill="${light}"/>` : ''}
    <path d="M46 44l-4 12M56 46l-3 13M66 48l-1 13M76 50l2 12M86 52l5 10" fill="none"/>${rings}
    <path d="M74 22c18-6 32 4 40 17-8 14-24 18-37 13-10-5-13-24-3-30z" fill="${hex}"/>
    <path d="M100 25l17 3-10 5" fill="${dark}"/>
    <path d="M58 21q5-2 9 0M80 25q6-2 11 0" fill="none" stroke="${light}" stroke-width="3.5"/>
    <circle cx="99" cy="37" r="5.5" fill="#fff"/><circle cx="101" cy="37" r="2.6" fill="${INK}" stroke="none"/>
    ${mutant ? `<circle cx="87" cy="33" r="5" fill="#fff"/><circle cx="88" cy="33" r="2.2" fill="${INK}" stroke="none"/><g fill="#b6ff3c" stroke="none"><circle cx="70" cy="34" r="4"/><circle cx="52" cy="33" r="3"/><circle cx="37" cy="42" r="3"/></g>` : ''}
  </g>`;
}
const SHELLS: Record<Exclude<Species, 'crevette'>, (mutant: boolean) => string> = {
  moule: (m) => `<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><path d="M18 58C16 30 52 8 104 20c2 26-34 50-66 48-12 0-20-4-20-10z" fill="${m ? '#4b8f3a' : '#2f4a86'}"/><path d="M22 56C32 36 66 22 102 22 90 46 60 62 34 62c-6 0-12-2-12-6z" fill="${m ? '#c8f56a' : '#ffb067'}"/><path d="M30 36q22-19 58-18" fill="none" stroke="${m ? '#a8e05a' : '#7f9be0'}" stroke-width="4" stroke-linecap="round"/>${m ? `<circle cx="58" cy="46" r="7" fill="#fff"/><circle cx="60" cy="46" r="3" fill="${INK}"/>` : ''}</g>`,
  huitre: (m) => `<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><path d="M12 50q-2-14 12-22 6-14 24-14 14-10 32-2 20 0 24 16 10 12-2 24-4 14-24 14-16 10-34 4-26 0-32-20z" fill="${m ? '#7fa65a' : '#8b93a5'}"/><path d="M26 48q2-18 24-20 26-6 42 10 0 18-24 22-34 6-42-12z" fill="${m ? '#e4ffc0' : '#f4efe6'}"/><circle cx="66" cy="44" r="8" fill="#fff"/><path d="M62 41q2-3 5-3" fill="none" stroke="#c9d3e8" stroke-width="3" stroke-linecap="round"/></g>`,
  saumon: (m) => `<g stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"><path d="M26 40L4 20q-2 20 4 20-6 2-4 22z" fill="${m ? '#7bd046' : '#e8705a'}"/><path d="M20 40Q50 8 92 22q20 8 24 20-6 14-26 20Q48 70 20 40z" fill="${m ? '#a6e85a' : '#ff9a82'}"/><path d="M28 44q34 18 82 4-8 10-22 14-36 6-60-18z" fill="${m ? '#e8ffc4' : '#ffe3da'}" stroke="none"/><path d="M52 18q10-14 24-8l-2 9z" fill="${m ? '#7bd046' : '#e8705a'}"/><path d="M84 26q-8 14 0 30" fill="none"/><circle cx="98" cy="36" r="5" fill="#fff"/><circle cx="99.5" cy="36" r="2.4" fill="${INK}" stroke="none"/>${m ? `<circle cx="88" cy="33" r="4.5" fill="#fff"/><circle cx="89" cy="33" r="2" fill="${INK}" stroke="none"/>` : ''}<g fill="${INK}" stroke="none" opacity=".35"><circle cx="56" cy="28" r="2.4"/><circle cx="66" cy="24" r="2"/><circle cx="46" cy="34" r="2"/><circle cx="70" cy="33" r="2"/></g></g>`,
};
export const creatureMarkup = (species: Species, tint: Tint, mutant = false): string =>
  (species === 'crevette' ? shrimpMarkup(COLOR_LABEL[tint].hex, mutant) : SHELLS[species](mutant));
export const creatureSvg = (species: Species, tint: Tint, mutant: boolean): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 84" width="240" height="168">${creatureMarkup(species, tint, mutant)}</svg>`;
/** level 1 : dans l'assiette. level 2 : sous la cloche d'argent. */
export function Creature({ species, tint = species === 'crevette' ? 'rose' : 'nature', level = 0, mutant = false, size = 48 }: { species: Species; tint?: Tint; level?: number; mutant?: boolean; size?: number }) {
  const plate = level > 0 ? `<g stroke="${INK}" stroke-width="2.6"><ellipse cx="60" cy="68" rx="54" ry="12" fill="${level === 2 ? '#ffc93c' : '#fff'}"/><ellipse cx="60" cy="66" rx="36" ry="6" fill="none" opacity=".4"/></g>` : '';
  const extra = level === 2 ? `<path d="M98 6l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffc93c" stroke="${INK}" stroke-width="2"/><path d="M20 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffc93c" stroke="${INK}" stroke-width="2"/>`
    : level === 1 ? `<path d="M44 12q-6-6 0-12M62 10q-6-6 0-12M80 12q-6-6 0-12" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".55"/>` : '';
  const body = level > 0 ? `<g transform="translate(17 8) scale(.72)">${creatureMarkup(species, tint, mutant)}</g>` : creatureMarkup(species, tint, mutant);
  return <svg class="creature" viewBox="0 -4 120 88" width={size} height={size * 0.73} aria-hidden="true" dangerouslySetInnerHTML={{ __html: plate + body + extra }} />;
}

// --- Icônes des cinq actions ---------------------------------------------------

const ICONS: Record<string, string> = {
  raise: '<path d="M32 53C10 39 6 27 12 18c6-8 16-6 20 3 4-9 14-11 20-3 6 9 2 21-20 35z" fill="#ff8f8a"/><path d="M19 22q3-4 7-2" fill="none" stroke="#fff" stroke-width="4"/>',
  build: '<path d="M8 34h48v20H8z" fill="#7fd6e0"/><path d="M8 40q6-5 12 0t12 0 12 0 12 0" fill="none"/><path d="M32 30V8M23 16l9-9 9 9" fill="none" stroke-width="5"/>',
  cook: '<path d="M10 30h38v12q0 12-12 12H22q-12 0-12-12z" fill="#ffc93c"/><path d="M48 34h12" stroke-width="6"/><path d="M20 22q-5-6 0-12M30 22q-5-6 0-12M40 22q-5-6 0-12" fill="none"/>',
  sell: '<path d="M8 26L30 6l26 2 2 24-22 22z" fill="#ffc93c"/><circle cx="46" cy="18" r="4.5" fill="#fff"/><path d="M36 26q-9-2-11 6t5 11M22 32h11M21 38h9" fill="none"/>',
  trick: '<path d="M10 20q22-9 44 0 2 22-10 24-8 1-12-8-4 9-12 8-12-2-10-24z" fill="#b98be0"/><path d="M17 27q6-5 11 2-7 4-11-2zM47 27q-6-5-11 2 7 4 11-2z" fill="#fff"/><path d="M54 20l8-6M10 20l-8-6" fill="none"/>',
};
export function Icon({ name, size = 44 }: { name: string; size?: number }) {
  return <svg viewBox="0 0 64 60" width={size} height={size} aria-hidden="true" stroke={INK} stroke-width="3" stroke-linecap="round" stroke-linejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[name] }} />;
}
export const Emo = ({ children }: { children: ComponentChildren }) => <span class="emo" aria-hidden="true">{children}</span>;
