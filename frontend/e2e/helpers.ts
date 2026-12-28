import { expect, type Page } from '@playwright/test';

// Geslo začasne testne baze (Seed__Password), ne pravega okolja.
export const password = 'verify-geslo-12345';

export const section = (page: Page, heading: string) =>
  page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: heading, exact: true }) });

export const entry = (page: Page, text: string) => page.locator('article.entry').filter({ hasText: text });

export const invitation = (page: Page, group: string) => page.locator('div.entry').filter({ hasText: group });

export const unique = (name: string) => `${name} ${crypto.randomUUID().slice(0, 8)}`;

export const euros = (cents: number) =>
  new Intl.NumberFormat('sl-SI', { style: 'currency', currency: 'EUR' }).format(cents / 100);

export async function fillLogin(page: Page, email: string) {
  await page.getByLabel('E-pošta').fill(email);
  await page.getByLabel('Geslo').fill(password);
  await page.getByRole('button', { name: 'Prijava' }).click();
}

export async function login(page: Page, name: string) {
  await page.goto('/');
  await fillLogin(page, `${name.toLowerCase()}@minibank.test`);
  await expect(page.getByRole('heading', { name: `Pozdravljeni, ${name}.` })).toBeVisible();
}

export async function logout(page: Page) {
  await page.getByRole('button', { name: 'Odjava' }).click();
  await expect(page.getByRole('button', { name: 'Prijava' })).toBeVisible();
}

export async function switchUser(page: Page, name: string) {
  await logout(page);
  await login(page, name);
}

export const balance = (page: Page) => page.locator('.account strong');

export async function balanceCents(page: Page) {
  return Number((await balance(page).innerText()).replace(/\D/g, ''));
}

export async function submitTransfer(page: Page, target: string, amount: string, purpose: string) {
  const form = section(page, 'Novo nakazilo');
  await form.getByLabel('Prejemnikov račun').fill(target);
  await form.getByLabel('Znesek v EUR').fill(amount);
  await form.getByLabel('Namen').fill(purpose);
  await form.getByRole('button', { name: 'Oddaj nakazilo' }).click();
}

/** Ana ustvari skupino z Borom in odda enakomerno razdeljen strošek; Bor ga potrdi. Na koncu je prijavljen Bor. */
export async function confirmedExpense(page: Page, group: string, title: string, total: string) {
  await login(page, 'Ana');
  await page.getByLabel('Ime nove skupine').fill(group);
  await page.getByRole('button', { name: 'Ustvari skupino' }).click();
  await section(page, group).getByLabel('E-pošta komitenta').fill('bor@minibank.test');
  await section(page, group).getByRole('button', { name: 'Povabi' }).click();
  await expect(section(page, group).getByLabel('E-pošta komitenta')).toHaveValue('');

  await switchUser(page, 'Bor');
  await invitation(page, group).getByRole('button', { name: 'Sprejmi' }).click();
  await expect(section(page, group).getByText('Člani: ')).toContainText('Bor');

  await switchUser(page, 'Ana');
  await page.getByRole('button', { name: group, exact: true }).click();
  await section(page, group).getByLabel('Naziv').fill(title);
  await section(page, group).getByLabel('Znesek v EUR').fill(total);
  await section(page, group).getByLabel('Bor', { exact: true }).check();
  await section(page, group).getByRole('button', { name: 'Shrani osnutek' }).click();
  await entry(page, title).getByRole('button', { name: 'Oddaj v potrditev' }).click();
  await expect(entry(page, title)).toContainText('Čaka na potrditve');

  await switchUser(page, 'Bor');
  await page.getByRole('button', { name: group, exact: true }).click();
  await entry(page, title).getByRole('button', { name: 'Potrdi svoj delež' }).click();
  await expect(section(page, group).locator('article.entry')).toContainText('različica 1 · Potrjeno');
}
