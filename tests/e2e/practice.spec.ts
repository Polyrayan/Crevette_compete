import { expect, test } from '@playwright/test';

for (const [name, size] of Object.entries({ grand: { width: 412, height: 839 }, petit: { width: 360, height: 640 }, large: { width: 1024, height: 700 } })) {
  test(`le tutoriel se joue jusqu’au bout, écran ${name}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize(size);
    await page.goto('/#tuto');
    const shot = (n: string) => (process.env.SHOTS ? page.waitForTimeout(700).then(() => page.screenshot({ path: `${process.env.SHOTS}/pr-${name}-${n}.png` })) : Promise.resolve());
    const act = (kind: string) => page.locator(`.act.${kind}`).click();
    const coach = page.locator('.coach-say p');
    const next = async (n: string) => { await expect(page.locator('.act-card')).toBeVisible(); await page.waitForTimeout(500); await shot(n); await page.getByRole('button', { name: 'Suite' }).click(); };
    await shot('0');
    await page.getByRole('button', { name: 'C’est parti' }).click();
    await expect(coach).toContainText('Élever');
    await shot('1a');
    await act('raise');
    await expect(coach).toContainText('Cuisiner');
    await act('cook');
    await shot('1b');
    await page.locator('.sheet .choice').first().click();
    await shot('1c');
    await page.getByRole('button', { name: 'Voir ce qui se passe' }).click();
    await next('1d');
    await act('sell');
    await page.locator('.sheet .choice', { hasText: /brut/i }).click(); // le mauvais produit : le guide corrige
    await page.locator('.till .btn').click();
    await expect(coach).toContainText('cuisinées');
    await act('sell');
    await page.locator('.sheet .choice', { hasText: /cuisin/i }).click();
    await shot('2a');
    await page.locator('.till .btn').click();
    await act('raise');
    await page.getByRole('button', { name: 'Voir ce qui se passe' }).click();
    await next('2b');
    await act('trick');
    await shot('3a');
    await page.locator('.sheet .choice', { hasText: 'Faux avis' }).click();
    await shot('3b');
    await page.locator('.sheet button', { hasText: 'Capitaine Vis' }).click();
    await act('raise');
    await page.getByRole('button', { name: 'Voir ce qui se passe' }).click();
    await next('3c');
    await next('3d');
    await expect(page.getByRole('heading', { name: 'Tu sais jouer !' })).toBeVisible();
    await shot('4');
    await page.getByRole('button', { name: 'Jouer pour de vrai' }).click();
    await expect(page.getByRole('button', { name: 'Créer une partie' })).toBeVisible();
    await shot('5');
    expect(page.url()).not.toContain('tuto');
    expect(errors).toEqual([]);
  });
}
