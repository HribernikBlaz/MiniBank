import { expect, test } from '@playwright/test';
import {
  balance, balanceCents, confirmedExpense, entry, euros, fillLogin, login, logout, password, section, submitTransfer,
  switchUser, unique,
} from './helpers';

test('US02 nakazilo do 500 EUR se izvede in ga vidita oba komitenta', async ({ page }) => {
  const purpose = unique('Kosilo');
  await login(page, 'Ana');
  const before = await balanceCents(page);

  await submitTransfer(page, 'MB-BOR', '30,00', purpose);
  await expect(section(page, 'Novo nakazilo').getByRole('status')).toHaveText('Izvedeno');

  await page.reload();
  await expect(balance(page)).toHaveText(euros(before - 3000));
  await expect(page.getByRole('row').filter({ hasText: purpose })).toContainText('Odliv');

  await switchUser(page, 'Bor');
  await expect(page.getByRole('row').filter({ hasText: purpose })).toContainText('Priliv');
});

test('US16 nakazilo nad 500 EUR spremeni stanje šele po odobritvi uslužbenca', async ({ page }) => {
  const purpose = unique('Najemnina');
  await login(page, 'Ana');
  const before = await balanceCents(page);

  await submitTransfer(page, 'MB-CENE', '650', purpose);
  await expect(section(page, 'Novo nakazilo').getByRole('status')).toHaveText('Čaka na odobritev');
  await page.reload();
  await expect(balance(page)).toHaveText(euros(before));

  await switchUser(page, 'Usluzbenec');
  await entry(page, purpose).getByRole('button', { name: 'Odobri' }).click();
  await expect(page.getByRole('status')).toHaveText('Izvedeno');
  await expect(entry(page, purpose)).toHaveCount(0);

  await switchUser(page, 'Ana');
  await expect(balance(page)).toHaveText(euros(before - 65000));
  await expect(section(page, 'Novo nakazilo').getByRole('listitem').filter({ hasText: purpose })).toContainText('Izvedeno');
});

test('US07 dolžnik poravna potrjen skupinski strošek', async ({ page }) => {
  const group = unique('Izlet');
  const title = unique('Večerja');
  await confirmedExpense(page, group, title, '60');
  const before = await balanceCents(page);

  const obligations = section(page, 'Obveznosti skupine');
  await obligations.getByRole('button', { name: 'Poravnaj' }).click();
  await expect(obligations.getByRole('status')).toHaveText('Izvedeno');

  await page.reload();
  await expect(balance(page)).toHaveText(euros(before - 3000));
  await page.getByRole('button', { name: group, exact: true }).click();
  await obligations.getByLabel('Prikaži').selectOption('Poravnane postavke');
  await expect(obligations.locator('article.entry')).toContainText('Bor → Ana · Poravnano');
});

test('US11 in US15 organizator spremlja proračun in izvozi obračun', async ({ page }) => {
  const group = unique('Stanovanje');
  const title = unique('Nakup');
  await confirmedExpense(page, group, title, '80');

  await switchUser(page, 'Ana');
  await page.getByRole('button', { name: group, exact: true }).click();
  const today = await section(page, group).getByLabel('Datum plačila').inputValue();
  const budget = section(page, 'Proračun');
  await budget.getByLabel('Proračun v EUR').fill('200');
  await budget.getByLabel('Od', { exact: true }).fill(today);
  await budget.getByLabel('Do', { exact: true }).fill(today);
  await budget.getByRole('button', { name: 'Shrani proračun' }).click();
  await expect(budget.getByRole('status')).toHaveText('Proračun je shranjen.');

  await page.reload();
  await page.getByRole('button', { name: group, exact: true }).click();
  await expect(budget).toContainText('Poraba 80,00 € (40 %)');
  await expect(budget).toContainText('Preostanek 120,00 €');

  const exporting = section(page, 'Izvoz obračuna');
  await exporting.getByLabel('Stroški od').fill(today);
  await exporting.getByLabel('Stroški do').fill(today);
  const response = page.waitForResponse('**/export?*');
  const download = page.waitForEvent('download');
  await exporting.getByRole('button', { name: 'Izvozi CSV' }).click();
  expect((await download).suggestedFilename()).toBe(`obracun-${today}-${today}.csv`);
  expect(await (await response).text()).toContain(`${title};${today};Ana;Bor;40,00;0,00;40,00`);
});

test('US17 administrator ustvari dostop in ga nato onemogoči', async ({ page }) => {
  const name = unique('Dana');
  const email = `${name.replace(' ', '.').toLowerCase()}@minibank.test`;
  await login(page, 'Admin');
  await page.getByLabel('Ime', { exact: true }).fill(name);
  await page.getByLabel('E-pošta').fill(email);
  await page.getByLabel('Začetno geslo').fill(password);
  await page.getByRole('button', { name: 'Ustvari dostop' }).click();
  await expect(page.getByRole('status')).toHaveText('Uporabniški dostop je ustvarjen.');

  await logout(page);
  await fillLogin(page, email);
  await expect(page.getByRole('heading', { name: `Pozdravljeni, ${name}.` })).toBeVisible();
  await expect(page.getByText('Nimate odprtega računa.')).toBeVisible();

  await switchUser(page, 'Admin');
  await entry(page, email).getByLabel('Aktiven dostop').uncheck();
  await entry(page, email).getByRole('button', { name: 'Shrani dostop' }).click();
  await expect(page.getByRole('status')).toHaveText('Dostop je posodobljen.');

  await logout(page);
  await fillLogin(page, email);
  await expect(page.getByRole('alert')).toHaveText('Prijava ni uspela');
});
