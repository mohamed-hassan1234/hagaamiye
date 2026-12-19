import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const creds = () => JSON.parse(fs.readFileSync(path.join(here, '..', '.e2e-admin.json'), 'utf8')) as { email: string; password: string };

test.describe('CMS', () => {
  test.skip(({ isMobile }) => isMobile, 'CMS flow is covered on desktop');

  test('rejects wrong credentials', async ({ page }) => {
    await page.goto('/admin');
    await page.getByLabel(/email/i).fill(creds().email);
    await page.getByLabel(/password/i).fill('not-the-password');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByText(/incorrect email or password/i)).toBeVisible();
  });

  test('edit draft → preview stays private → publish → live', async ({ page, request }) => {
    const { email, password } = creds();
    await page.goto('/admin');
    await page.getByLabel(/email/i).fill(email);
    await page.getByLabel(/password/i).fill(password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: /welcome/i })).toBeVisible();

    await page.goto('/admin/intro');
    const field = page.locator('input[lang=en]').nth(1); // wave text (English)
    await field.fill('Every voice matters — e2e');
    await page.getByRole('button', { name: /save draft/i }).click();
    await expect(page.getByText(/draft saved/i)).toBeVisible();

    let pub = await (await request.get('/api/v1/public/bootstrap')).json();
    expect(pub.intro.waveText.en).not.toBe('Every voice matters — e2e');

    await page.getByRole('button', { name: /^publish$/i }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: /publish/i }).click();
    await expect(page.getByText(/published/i).first()).toBeVisible();
    pub = await (await request.get('/api/v1/public/bootstrap')).json();
    expect(pub.intro.waveText.en).toBe('Every voice matters — e2e');
  });
});
