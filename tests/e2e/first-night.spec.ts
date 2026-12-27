// Ce qui arrive vraiment à une première soirée : personne ne connaît les règles, les téléphones dorment, on se trompe de bouton.
import { expect, test, type Page } from '@playwright/test';

async function create(page: Page, bots: number): Promise<string> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Créer une partie' }).click();
  await page.getByLabel('Ton pseudo').fill('Hôte');
  await page.getByRole('button', { name: 'Ouvrir la table' }).click();
  await page.getByRole('button', { name: 'Passer' }).click(); // les règles s'ouvrent la première fois
  for (let i = 0; i < bots; i += 1) await page.locator('.crew .add button').click();
  return (await page.locator('.ticket-code strong').innerText()).trim();
}
async function join(page: Page, code: string, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Rejoindre', exact: true }).click();
  await page.getByLabel('Code de la table').fill(code);
  await page.getByLabel('Ton pseudo').fill(name);
  await page.getByRole('button', { name: 'Rejoindre la table' }).click();
}

test('les règles se ferment quand la partie commence', async ({ browser }) => {
  const [host, lea] = await Promise.all([browser.newPage(), browser.newPage()]);
  const code = await create(host, 2);
  await lea.goto('/');
  await join(lea, code, 'Léa');
  await expect(lea.locator('.tutorial')).toBeVisible();
  await expect(host.locator('.crew')).toContainText('Léa');
  await host.getByRole('button', { name: /Commencer/ }).click();
  await expect(lea.locator('.tutorial')).toBeHidden();
  await expect(lea.locator('.setup')).toBeVisible();
});

test('un pseudo refusé garde le code tapé, et on attend un hôte dont le téléphone dormait', async ({ browser }) => {
  const [host, lea] = await Promise.all([browser.newPage(), browser.newPage()]);
  const code = await create(host, 0);
  await expect.poll(() => host.locator('.banner').count()).toBe(0);
  await lea.goto('/');
  await join(lea, code, 'hôte');
  await expect(lea.getByRole('alert')).toContainText('déjà pris');
  await expect(lea.getByLabel('Code de la table')).toHaveValue(code);
  // L'hôte disparaît le temps d'envoyer l'invitation, puis revient.
  await host.goto('about:blank');
  await lea.getByLabel('Ton pseudo').fill('Léa');
  await lea.getByRole('button', { name: 'Rejoindre la table' }).click();
  await lea.waitForTimeout(2500);
  await host.goto('/');
  await expect(lea.locator('.crew')).toContainText('Léa', { timeout: 30_000 });
});

test('le crieur annonce, toute la table le lit, et la révélation tamponne', async ({ browser }) => {
  const [host, lea] = await Promise.all([browser.newPage(), browser.newPage()]);
  const code = await create(host, 2);
  await lea.goto('/');
  await join(lea, code, 'Léa');
  await lea.getByRole('button', { name: 'Passer' }).click();
  await host.getByRole('button', { name: /Commencer/ }).click();
  for (const page of [host, lea]) await page.locator('.water.normal').click();
  // À la première manche, la parole est à l'hôte.
  await expect(lea.locator('.crier')).toContainText('La parole est à Hôte');
  await host.getByRole('button', { name: 'Je ne vends rien' }).click();
  await expect(lea.locator('.crier.said')).toContainText('je ne vends rien');
  await lea.getByRole('button', { name: 'Compris' }).click();
  await expect(lea.locator('.tabs-top .said')).toContainText('Hôte : « je ne vends rien »');
  // L'hôte tient parole, sauf si le JT du soir laisse vendre : alors il ment.
  const lies = !(await host.locator('.act.sell').isDisabled());
  await host.locator('.act.raise').click();
  if (lies) { await host.locator('.act.sell').click(); await host.locator('.sheet .btn.yolk').click(); } else await host.locator('.act.raise').click();
  for (let i = 0; i < 2; i += 1) await lea.locator('.act.raise').click();
  await expect(host.locator('.reveal')).toBeVisible({ timeout: 30_000 });
  await host.getByRole('button', { name: 'Suite' }).click();
  await expect(lea.locator('.reveal.pledge')).toContainText('Hôte avait annoncé');
  await expect(lea.locator('.verdict')).toHaveText(lies ? 'Menti !' : 'Parole tenue');
  await expect(host.locator('.reveal.pledge')).toContainText('Tu avais annoncé');
});
