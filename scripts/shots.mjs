// Joue une partie contre des robots et photographie chaque écran.
// Usage : npm run dev, puis node scripts/shots.mjs <url> <dossier> [largeur] [hauteur] [robots]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [url, dir, w = '390', h = '844', bots = '6'] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await (await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, locale: 'fr-FR' })).newPage();
page.on('pageerror', (e) => console.log('ERREUR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
page.setDefaultTimeout(4000);
const seen = {};
const shot = async (name) => {
  if (seen[name]) return; seen[name] = true;
  await page.waitForTimeout(1100);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  if (wide) console.log('DÉBORDE', name);
  await page.screenshot({ path: `${dir}/${name}.png` });
};
const tap = (name) => page.getByRole('button', { name }).first().click({ timeout: 4000 });
const phase = () => page.evaluate(() => document.querySelector('.stage')?.className.match(/p-(\w+)/)?.[1] ?? 'none');
const skip = async () => { await tap('Menu'); await tap('Passer cette étape'); await page.waitForTimeout(150); };

await page.goto(url);
await shot('01-accueil');
await tap('Règles en bref'); await shot('02-tuto'); await tap('Passer');
await tap('Créer une partie');
await page.getByLabel('Ton pseudo').fill('Suzanne');
await shot('03-creation');
await tap('Ouvrir la table');
await page.waitForSelector('.lobby'); await page.waitForTimeout(300);
if (await page.locator('.tutorial').count()) await tap('Passer');
for (let i = 0; i < +bots; i += 1) await page.locator('.crew .add button').click();
await shot('04-salon');
await page.locator('.crew .me > button').dispatchEvent('click'); await shot('05-avatars'); await tap('Fermer');
await tap('5 manches'); await tap(/Commencer/);
await shot('06-eau');
await page.locator('.water.bio').click();
const start = Date.now(); let cooked = false;
for (let i = 0; i < 400 && Date.now() - start < 62_000; i += 1) {
  const p = await phase();
  if (p === 'end') break;
  if (p === 'manage') {
    const paper = page.getByRole('button', { name: 'Remplir le formulaire' });
    if (await paper.count()) { await shot('10-formulaire'); await paper.click(); await shot('10-formulaire-b'); for (let k = 0; k < 3; k += 1) await page.locator('.paper .btn').first().click(); }
    await shot('10-bassin');
    if (await page.locator('.panel .actions').count()) {
      if (!seen['11-agrandir']) {
        await page.locator('.act.build').click(); await shot('11-agrandir'); await page.locator('.choice:not(:disabled)').first().click(); await shot('11-agrandir-eau'); await page.locator('.choice').nth(1).click();
        await page.locator('.act.trick').click(); await shot('12-coupbas'); await page.locator('.choice').nth(0).click(); await shot('12-cible'); await page.locator('.faces button').first().click();
        await shot('13-attente');
      } else if (!cooked) {
        cooked = true;
        await shot('14-deux-bassins');
        await page.locator('.act.cook').click(); await shot('14-cuisiner'); await page.locator('.choice').first().click();
        await page.locator('.act.sell').click(); await shot('15-vendre'); await page.locator('.choice').first().click(); await shot('15-vendre-b'); await page.locator('.sheet .btn.yolk').click();
        await shot('16-reserve');
      }
    }
    await page.waitForTimeout(100);
    if (await phase() === 'manage') await skip();
  } else if (p === 'reveal') {
    const kind = (await page.locator('.reveal').getAttribute('class')).split(' ').find((c) => ['market', 'trick', 'tax', 'facts', 'nosale'].includes(c));
    await shot(`20-reveal-${kind}`);
    if (await phase() === 'reveal') await tap(/Suite/).catch(() => {});
    await page.waitForTimeout(120);
  } else {
    const round = await page.locator('.hud-round').getAttribute('aria-label').catch(() => '');
    const n = /Manche (\d)/.exec(round ?? '')?.[1] ?? '';
    await shot({ jt: `09-jt-${n <= 3 ? n : 'x'}`, vote: `08-vote-${n}`, plea: '08-plaidoirie', decree: '08-decret', voteResult: `08-resultat-${n}`, recap: `30-bilan-${n <= 2 ? n : 'x'}` }[p] ?? p);
    if (await phase() === p && p !== 'setup') await skip().catch(() => {}); else await page.waitForTimeout(300);
  }
}
await shot('40-fin'); await page.locator('.finale').click(); await page.waitForTimeout(1500); await page.screenshot({ path: `${dir}/40-fin-b.png` });
for (const [label, name] of [['Trophées', '41-trophees'], ['Qui a fait quoi ?', '42-secrets']]) { const t = page.getByRole('tab', { name: label }); if (await t.count()) { await t.click(); await shot(name); } }
console.log(Object.keys(seen).join(' '));
await browser.close();
