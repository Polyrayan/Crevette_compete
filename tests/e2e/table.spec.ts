import { expect, test, type Browser, type Page } from '@playwright/test';

async function phone(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.addInitScript(() => localStorage.setItem('crevettes.prefs', JSON.stringify({ tutorial: true })));
  return page;
}
async function openTable(page: Page, bots: number): Promise<string> {
  await page.goto('/');
  await page.getByRole('button', { name: 'Créer une partie' }).click();
  await page.getByLabel('Ton pseudo').fill('Hôte');
  await page.getByRole('button', { name: 'Ouvrir la table' }).click();
  for (let i = 0; i < bots; i += 1) await page.locator('.crew .add button').click();
  await page.waitForTimeout(2500); // inscription du code auprès du serveur de rencontre
  return (await page.locator('.ticket-code strong').innerText()).trim();
}
async function sit(page: Page, code: string, name: string): Promise<void> {
  await page.goto(`/#${code}`);
  await page.getByLabel('Ton pseudo').fill(name);
  await page.getByRole('button', { name: 'Rejoindre la table' }).click();
  await expect(page.locator('.crew')).toContainText(name);
}

test('trois téléphones jouent une manche ensemble, avec un rechargement en route', async ({ browser }) => {
  const [host, lea, tom] = await Promise.all([phone(browser), phone(browser), phone(browser)]);
  const code = await openTable(host, 1);
  await Promise.all([sit(lea, code, 'Léa'), sit(tom, code, 'Tom')]);
  await host.getByRole('button', { name: /Commencer/ }).click();
  for (const page of [host, lea, tom]) await page.locator('.water.normal').click();
  // Celui qui a la parole annonce au lieu de dire « Compris ».
  for (const page of [host, lea, tom]) await page.getByRole('button', { name: /Compris|Je ne vends rien/ }).click();

  await expect(tom.locator('.manage')).toBeVisible();
  await tom.reload(); // écran verrouillé, onglet rechargé : Tom retrouve sa place
  await expect(tom.locator('.manage')).toBeVisible();
  for (const page of [host, lea, tom]) {
    await page.locator('.act.raise').click();
    // Le JT du soir peut interdire la vente : dans ce cas, on élève encore.
    if (await page.locator('.act.sell').isDisabled()) { await page.locator('.act.raise').click(); continue; }
    await page.locator('.act.sell').click();
    await page.locator('.sheet .btn.yolk').click();
  }
  for (const page of [host, lea, tom]) await expect(page.locator('.reveal')).toBeVisible();
  await expect(lea.locator('.recap')).toBeVisible({ timeout: 40_000 });
  await expect(lea.locator('.notes')).toContainText(/Vente|crevettes de plus/);
});

test('l’hôte recharge sa page et la partie reprend', async ({ browser }) => {
  const [host, lea] = await Promise.all([phone(browser), phone(browser)]);
  const code = await openTable(host, 2);
  await sit(lea, code, 'Léa');
  await host.getByRole('button', { name: /Commencer/ }).click();
  await expect(lea.locator('.setup')).toBeVisible();
  await host.reload();
  await expect(host.getByText('Pause apéro')).toBeVisible();
  await expect(host.getByText('Tout le monde est là.')).toBeVisible({ timeout: 40_000 });
  await host.getByRole('button', { name: 'Reprendre' }).click();
  await lea.locator('.water.bio').click();
  await host.locator('.water.bio').click();
  await expect(lea.locator('.news')).toBeVisible();
});

test('un mauvais code est expliqué, un pseudo pris est refusé', async ({ browser }) => {
  const [host, lea] = await Promise.all([phone(browser), phone(browser)]);
  await lea.goto('/#ZZZZ');
  await lea.getByLabel('Ton pseudo').fill('Léa');
  await lea.getByRole('button', { name: 'Rejoindre la table' }).click();
  await expect(lea.getByRole('alert')).toContainText('Aucune table');
  const code = await openTable(host, 0);
  await lea.goto('/');
  await lea.goto(`/#${code}`);
  await lea.reload();
  await lea.getByLabel('Ton pseudo').fill('hôte');
  await lea.getByRole('button', { name: 'Rejoindre la table' }).click();
  await expect(lea.getByRole('alert')).toContainText('déjà pris');
});

test('une télé rejoint la table, suit la partie sans y jouer et revient après un rechargement', async ({ browser }) => {
  const tv = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, isMobile: false, hasTouch: false })).newPage();
  const host = await phone(browser);
  const code = await openTable(host, 3);
  await tv.goto('/');
  await tv.getByRole('button', { name: 'Cet écran est la télé' }).click();
  await expect(tv.locator('.tv-keypad')).toBeVisible();
  for (const letter of code) await tv.keyboard.press(letter);
  await expect(tv.locator('.tv-guests li')).toHaveCount(4);
  await expect(host.locator('.crew h2')).toContainText('4 à table'); // la télé ne compte pas
  await host.getByRole('button', { name: /Commencer/ }).click();
  await expect(tv.locator('.tv-waters')).toBeVisible();
  await tv.reload();
  await expect(tv.locator('.tv-crew li')).toHaveCount(4);
  await host.locator('.water.bio').click();
  await expect(tv.locator('.tv-news')).toBeVisible();
  await host.getByRole('button', { name: 'Compris' }).click();
  await expect(tv.locator('.tv-market')).toBeVisible();
  // Les deux rechargent en même temps : la télé insiste au lieu d'oublier la table.
  await Promise.all([tv.reload(), host.reload()]);
  await expect(tv.locator('.tv-market')).toBeVisible({ timeout: 40_000 });
  await host.close();
  await tv.getByRole('button', { name: 'Changer de table' }).click({ timeout: 25_000 });
  await expect(tv.locator('.tv-keypad')).toBeVisible();
});
