import { test, expect } from '@playwright/test';

test.use({ locale: 'ru-RU', reducedMotion: 'reduce' });

test('composes the resort and all five sketches on a paused frame', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('e2e/studio/index.html');
  const screen = page.locator('section canvas');
  const image = () =>
    screen.evaluate((canvas) => {
      const ctx = (canvas as HTMLCanvasElement).getContext('2d')!;
      const data = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height).data;
      let sum = 0;
      for (let i = 0; i < data.length; i += 40) sum += data[i] + data[i + 1] + data[i + 2];
      return sum;
    });
  await expect(page.getByRole('button', { name: /Запустить/ })).toBeVisible();
  await expect(page.locator('.timing')).toHaveCount(9);
  await expect(page.locator('[data-particles]')).toContainText('157');
  await page.getByText('Туман у берега').click();
  await expect(page.locator('[data-particles]')).toContainText('78');
  await expect(page.locator('.timing')).toHaveCount(8);
  await page.getByText('Туман у берега').click();
  const first = await image();
  await page.getByText('Небо').click();
  expect(await image()).not.toBe(first);
  await page.getByText('Небо').click();
  // Canvas compositing may round a few colour channels differently on a second draw.
  expect(Math.abs((await image()) - first) / first).toBeLessThan(0.001);
  await page.getByText('Гол', { exact: true }).click();
  await page.getByText('Победа').click();
  await page.getByText('Портрет').click();
  await expect(screen).toHaveAttribute('width', '500');
  await expect(page.locator('aside canvas')).toHaveAttribute('width', '125');
  await page.getByText('Корт').click();
  await page.getByText('Пик').click();
  for (let i = 1; i <= 5; i++) {
    await page.locator('select').selectOption(String(i));
    await expect(page.locator('.timing')).toHaveCount(0);
    await expect(page.getByText('Победа')).toBeDisabled();
    const before = await image();
    await page.getByText('Архитектура').click();
    expect(await image()).not.toBe(before);
    await page.getByText('Архитектура').click();
  }
  await page.getByText('Альбом').click();
  await page.locator('select').selectOption('0');
  await expect(page.getByText('Победа')).toBeEnabled();
  await page.getByText('EN', { exact: true }).click();
  await page.getByRole('button', { name: /Play/ }).click();
  await expect.poll(() => page.locator('footer span').first().innerText()).toMatch(/^[1-9]/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('keeps the original sketch gallery standalone', async ({ page }) => {
  await page.goto('docs/backgrounds/lasers-concept.html');
  await expect(page.locator('article canvas')).toHaveCount(5);
  await page.locator('#pause').click();
  await page.locator('#phone').click();
  await expect(page.locator('article canvas').first()).toHaveAttribute('height', '800');
});
