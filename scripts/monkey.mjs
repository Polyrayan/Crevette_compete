// Singe : de vrais navigateurs jouent des parties entières en touchant n'importe quoi, avec rechargements et coupures.
// node scripts/monkey.mjs <url> <chromium|webkit> <invités> <manches 5|8> [graine] [dossier de captures] [--gentil]
import { chromium, webkit } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2); const gentle = args.includes('--gentil');
const [url, engine = 'chromium', guests = '3', rounds = '5', seed = '1', dir] = args.filter((a) => a !== '--gentil');
if (dir) mkdirSync(dir, { recursive: true });
let n = Number(seed); const rng = () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
const one = (list) => list[Math.floor(rng() * list.length)];
const browser = engine === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const SIZES = [[390, 844], [360, 640], [320, 568], [430, 932], [820, 1180], [1024, 700]];
const faults = []; const seen = new Set(); let acts = 0; let reloads = 0; let cuts = 0;
const fault = (who, text) => { const line = `${who} : ${text}`; if (!faults.includes(line)) { faults.push(line); console.log('DÉFAUT', line); } };
async function open(name, [width, height], tv = false) { // une taille d'écran par téléphone
  const context = await browser.newContext({ viewport: { width, height }, isMobile: !tv && engine !== 'webkit' ? true : undefined, hasTouch: !tv, locale: 'fr-FR' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => fault(name, `exception ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/vibrate|ERR_|WebSocket|Failed to load|PeerJS|network/i.test(m.text())) fault(name, `console ${m.text().slice(0, 300)}`); });
  if (rng() < 0.7) await page.addInitScript(() => { try { if (!localStorage.getItem('crevettes.prefs')) localStorage.setItem('crevettes.prefs', JSON.stringify({ tutorial: true })); } catch { /* page d'erreur hors ligne */ } });
  // Le WebKit de Windows n'a pas WebRTC : une doublure suffit pour une table de robots, sans invité.
  if (engine === 'webkit') await page.addInitScript(() => { window.RTCPeerConnection ??= class { createDataChannel() { return { close() {} }; } close() {} addEventListener() {} }; });
  return { name, page, context, tv };
}
const host = await open('Hôte', SIZES[Number(seed) % SIZES.length]);
await host.page.goto(url);
await host.page.getByRole('button', { name: 'Créer une partie' }).click();
await host.page.getByLabel('Ton pseudo').fill('Hôte');
await host.page.getByRole('button', { name: 'Ouvrir la table' }).click();
await host.page.waitForTimeout(3000);
const closeRules = async (page) => { for (let i = 0; i < 12; i += 1) { const b = page.locator('.tutorial button').last(); if (!(await b.isVisible().catch(() => false))) return; await page.getByRole('button', { name: /Passer|Suivant|À l’eau/ }).first().click({ timeout: 800 }).catch(() => {}); } };
await closeRules(host.page);
const code = (await host.page.locator('.ticket-code strong').innerText()).trim();
for (let i = Number(guests) + 1; i < 4; i += 1) await host.page.locator('.crew .add button').click();
const phones = await Promise.all(Array.from({ length: Number(guests) }, async (_, i) => {
  const g = await open(`Invité ${i + 1}`, SIZES[(i + 1) % SIZES.length]);
  await g.page.goto(`${url}#${code}`);
  await g.page.getByLabel('Ton pseudo').fill(g.name);
  await g.page.getByRole('button', { name: 'Rejoindre la table' }).click();
  await g.page.locator('.crew, .tutorial').first().waitFor({ timeout: 30_000 });
  return g;
}));
const start = Date.now();
const tv = await open('Télé', [1280, 720], true);
if (engine !== 'webkit') await tv.page.goto(`${url}#tv=${code}`);
if (rounds === '5') await host.page.getByRole('button', { name: '5 manches' }).click();
await host.page.getByRole('button', { name: /Commencer/ }).click();
const all = engine === 'webkit' ? [host] : [host, ...phones, tv];
const SAFE = /quitter|Repartir|Changer de table|Annuler/i;
async function look(p) {
  const { name, page } = p;
  if (p.cut) return false; // hors ligne : c'est la page d'erreur du navigateur
  const r = await page.evaluate(() => {
    const text = document.body.innerText; const w = document.documentElement;
    return { bad: text.match(/.{0,40}(undefined|NaN|\[object|\$\{|Infinity).{0,40}/)?.[0], crash: text.includes('Une vague a tout'), wide: w.scrollWidth - w.clientWidth, blank: text.trim().length < 3, phase: document.querySelector('.stage')?.className ?? document.querySelector('.tv-room')?.className ?? '?', end: !!document.querySelector('.finale, .tv-end') };
  }).catch(() => null);
  if (!r) return false;
  p.blanks = r.blank ? (p.blanks ?? 0) + 1 : 0; // vide un instant pendant un rechargement, c'est normal
  if (r.bad) fault(name, `texte « ${r.bad} »`); if (r.crash) fault(name, 'écran de secours'); if (r.wide > 1) fault(name, `déborde de ${r.wide}px en ${r.phase}`); if (p.blanks > 3) fault(name, `écran vide en ${r.phase}`);
  const key = `${name}-${r.phase}`.replace(/\W+/g, '-');
  if (dir && !seen.has(key)) { seen.add(key); await page.screenshot({ path: `${dir}/${key}.png` }).catch(() => {}); }
  return r.end;
}
async function poke({ page }) {
  acts += 1;
  await page.evaluate(([r, safe]) => {
    const top = document.querySelector('.tutorial') ?? [...document.querySelectorAll('.veil')].at(-1) ?? document.querySelector('#app');
    const list = [...top.querySelectorAll('button:not(:disabled)')].filter((b) => b.getClientRects().length && !new RegExp(safe, 'i').test(b.innerText));
    list[Math.floor(r * list.length)]?.click();
  }, [rng(), SAFE.source]).catch(() => {});
}
const limit = Date.now() + 14 * 60_000; let ended = false; let last = ''; let lastMove = Date.now();
while (!ended && Date.now() < limit) {
  await Promise.all(all.map(async (p) => { if (!p.tv && !p.cut) for (let i = 0; i < 3; i += 1) await poke(p); }));
  const ends = await Promise.all(all.map(look));
  ended = ends[0];
  if (!gentle) {
    const g = one(engine === 'webkit' ? [host] : [host, ...phones, tv].filter((p) => !p.cut));
    if (rng() < 0.03) { reloads += 1; await g.page.reload().catch(() => {}); }
    else if (rng() < 0.01) { reloads += 1; await host.page.reload().catch(() => {}); }
    else if (rng() < 0.02 && !g.cut && g !== host) { cuts += 1; g.cut = true; await g.context.setOffline(true); await g.page.reload().catch(() => {}); setTimeout(async () => { await g.context.setOffline(false).catch(() => {}); await g.page.goto(g.tv ? `${url}#tv=${code}` : url).catch(() => {}); g.cut = false; }, 6000); }
  }
  await host.page.getByRole('button', { name: 'Reprendre' }).click({ timeout: 150 }).catch(() => {});
  const now = await host.page.evaluate(() => `${document.querySelector('.stage')?.className} ${document.querySelector('.hud-round')?.getAttribute('aria-label')}`).catch(() => last);
  if (now !== last) { last = now; lastMove = Date.now(); } else if (Date.now() - lastMove > 120_000) { fault('Table', `bloquée en ${now}`); break; }
  await host.page.waitForTimeout(250);
}
if (ended) {
  await host.page.waitForTimeout(8000);
  const ends = await Promise.all(all.map(look));
  ends.forEach((e, i) => { if (!e) fault(all[i].name, 'pas arrivé à la fin'); });
  if (dir) await Promise.all(all.map((p) => p.page.screenshot({ path: `${dir}/fin-${p.name.replace(/\W+/g, '-')}.png` })));
}
console.log(`${engine} ${guests}+hôte+télé graine ${seed} : ${ended ? 'partie finie' : 'PARTIE NON FINIE'}, ${acts} appuis, ${reloads} rechargements, ${cuts} coupures, ${faults.length} défaut(s), ${Math.round((Date.now() - start) / 1000)} s`);
await browser.close();
process.exit(faults.length || !ended ? 1 : 0);
