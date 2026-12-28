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
  await expect(page.locator('.timing')).toHaveCount(8);
  await expect(page.locator('[data-particles]')).toContainText('358');
  await page.getByText('Туман у берега').click();
  await expect(page.locator('[data-particles]')).toContainText('191');
  await expect(page.locator('.timing')).toHaveCount(7);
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

test('draws named SVG parts independently with nested transforms and a shared viewBox', async ({
  page,
}) => {
  await page.goto('e2e/studio/index.html');
  const pixels = await page.evaluate(async () => {
    const modulePath = '/bouncewave/src/scenes/assets/SvgParts.ts';
    const { SvgParts } = (await import(
      /* @vite-ignore */ modulePath
    )) as typeof import('../src/scenes/assets/SvgParts');
    const art = new SvgParts(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 20 20">
    <g id="panel" transform="translate(2 2)" fill="#ff0000">
     <g transform="scale(2)"><path d="M0 0H4V4H0Z"/></g>
    </g>
    <g id="lamp" fill="currentColor"><circle cx="2" cy="2" r="2"/></g>
   </svg>`);
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext('2d')!;
    const pixel = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data);
    art.part('panel').fit(ctx, 0, 0, 40, 40);
    const lamp = art.part('lamp');
    lamp.draw(ctx, 8, 8, '#00ff00');
    lamp.draw(ctx, 34, 8, '#0000ff');
    return [
      pixel(10, 10),
      pixel(21, 21),
      pixel(25, 21),
      pixel(36, 10),
      ctx.getTransform().isIdentity,
    ];
  });
  expect(pixels).toEqual([
    [0, 255, 0, 255],
    [255, 0, 0, 255],
    [0, 0, 0, 0],
    [0, 0, 255, 255],
    true,
  ]);
});
