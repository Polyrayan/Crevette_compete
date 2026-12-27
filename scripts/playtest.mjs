// Banc de test pour joueurs lents : une partie par testeur, horloge gelée entre deux commandes.
// GET /<testeur>/start?robots=5&manches=8 | look | tap?t=<texte>&n=<rang> | type?label=&text= | wait?s=3
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
const [url, dir, port = '5300'] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const tables = new Map(); let count = 0;
async function open(name, size) {
  const [width, height] = (size ?? '390x844').split('x').map(Number);
  const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: 'fr-FR' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.clock.install();
  await page.goto(url);
  await page.clock.pauseAt(Date.now() + 1000);
  tables.set(name, { page, errors });
}
async function look(name) {
  const { page, errors } = tables.get(name);
  count += 1;
  const file = `${dir}/${name}-${String(count).padStart(4, '0')}.png`;
  await page.screenshot({ path: file, animations: 'disabled' });
  const seen = await page.evaluate(() => {
    const top = document.querySelector('.tutorial') ?? [...document.querySelectorAll('.veil')].at(-1) ?? document.querySelector('#app');
    const shown = (e) => e.getClientRects().length > 0;
    return { text: top.innerText.replace(/\n{2,}/g, '\n'), buttons: [...top.querySelectorAll('button')].filter(shown).map((b) => (b.getAttribute('aria-label') || b.innerText).replace(/\s+/g, ' ').trim() + (b.disabled ? ' [désactivé]' : '')) };
  });
  return `CAPTURE: ${file}\nTEXTE:\n${seen.text}\nBOUTONS:\n- ${seen.buttons.join('\n- ')}\n${errors.length ? `ERREURS: ${errors.join(' | ')}` : ''}`;
}
createServer(async (request, response) => {
  const { pathname, searchParams: q } = new URL(request.url, 'http://x');
  const [, name, command] = pathname.split('/');
  try {
    if (command === 'start') await open(name, q.get('taille'));
    const table = tables.get(name);
    if (!table) throw new Error('Commence par /start');
    const { page } = table;
    if (command === 'tap') {
      const wanted = q.get('t').toLowerCase().replace(/\s+/g, ' ');
      const done = await page.evaluate(([text, n]) => {
        const top = document.querySelector('.tutorial') ?? [...document.querySelectorAll('.veil')].at(-1) ?? document.querySelector('#app');
        const label = (b) => `${b.getAttribute('aria-label') ?? ''} ${b.innerText}`.replace(/\s+/g, ' ').trim().toLowerCase();
        const list = [...top.querySelectorAll('button')].filter((b) => label(b).includes(text) && !b.disabled);
        if (!list[n]) return false;
        list[n].click(); return true;
      }, [wanted, Number(q.get('n') ?? 0)]);
      if (!done) throw new Error(`Aucun bouton actif ne contient « ${wanted} »`);
      await page.clock.runFor(1200);
    }
    if (command === 'type') await page.getByLabel(q.get('label')).fill(q.get('text'));
    if (command === 'wait') await page.clock.runFor(Math.min(60, Number(q.get('s') ?? 3)) * 1000);
    if (command === 'start') await page.clock.runFor(1500);
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(await look(name));
  } catch (error) { response.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end(`ÉCHEC : ${error.message}`); }
}).listen(Number(port), '127.0.0.1', () => console.log('prêt'));
