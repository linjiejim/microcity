import { expect, test, type Locator, type Page } from '@playwright/test';

const demo = '/app/?t=D02%2008:00&q=low';

async function openWorld(page: Page) {
  await page.goto(demo);
  await expect(page.getByTestId('app')).toHaveAttribute('data-phase', 'ready', { timeout: 60_000 });
}

async function noHorizontalOverflow(container: Locator) {
  await expect.poll(() => container.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
}

for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [844, 390]] as const) {
  test.describe(`${width}×${height}`, () => {
    test.use({ viewport: { width, height }, contextOptions: { screen: { width, height } } });
    test('世界的控件、地图和人物卡在屏幕里，触摸可换天和跟随', async ({ page }) => {
      await openWorld(page);
      for (const id of ['nav-lab', 'camera-pov', 'settings-open', 'about', 'play', 'strip', 'day-next']) {
        await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
      }
      const world = page.getByTestId('world');
      expect((await world.boundingBox())!.height).toBeGreaterThan(140);
      await page.getByTestId('play').tap();
      await expect(page.getByTestId('play')).toHaveAttribute('title', /暂停/);
      await page.getByTestId('play').tap();
      await page.getByTestId('day-prev').tap();
      await expect(page.getByTestId('day-label')).toContainText('第 1 天');
      const strip = page.getByTestId('strip');
      const box = (await strip.boundingBox())!;
      await strip.tap({ position: { x: Math.round(box.width / 2), y: 12 } });
      await expect(page.getByTestId('clock')).toHaveText(/^(11:5[7-9]|12:0[0-3])$/);

      await page.getByTestId('people-toggle').tap();
      const resident = page.getByTestId('people').locator('.person-row').first();
      const name = await resident.locator('b').innerText();
      await resident.tap();
      await expect(page.getByTestId('people')).toBeHidden();
      await expect(page.getByTestId('person-name')).toHaveText(name);
      const card = page.getByTestId('person-card');
      await expect(card).toBeInViewport({ ratio: 1 });
      const details = card.locator('.card-body');
      expect(await details.evaluate((el) => el.clientHeight)).toBeGreaterThan(48);
      await noHorizontalOverflow(details);
      await card.getByTestId('wallet').scrollIntoViewIfNeeded();
      expect(await details.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await page.getByTestId('camera-pov').tap();
      await expect(page.getByTestId('camera-pov')).toHaveAttribute('aria-checked', 'true');
      await page.getByTestId('settings-open').tap();
      await expect(page.getByTestId('settings')).toBeInViewport({ ratio: 1 });
      await page.getByTestId('settings-close').tap();
      await noHorizontalOverflow(page.getByTestId('app'));
    });
  });
}

test.describe('窄屏画像与实验台', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('从画像滚到内容，完成一次实验并走进干预世界线', async ({ page }) => {
    await openWorld(page);
    await page.getByTestId('nav-portrait').tap();
    const portrait = page.getByTestId('portrait');
    await expect(page.getByTestId('p-headline')).toBeVisible();
    await noHorizontalOverflow(portrait);
    await page.getByTestId('portrait-tabs-calibration').tap();
    await expect(page.getByTestId('p-calibration')).toBeVisible();
    await noHorizontalOverflow(portrait);

    await page.getByTestId('nav-lab').tap();
    const lab = page.getByTestId('lab');
    await page.getByTestId('case-rain').tap();
    await page.getByTestId('lab-seeds').fill('2');
    await page.getByTestId('lab-days').fill('7');
    await page.getByTestId('lab-run').tap();
    await expect(page.getByTestId('lab-result')).toBeVisible({ timeout: 60_000 });
    await page.getByTestId('lab-all').tap();
    await noHorizontalOverflow(lab);
    expect(await lab.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.getByTestId('lab-affected').locator('.person-row').first().tap();
    await expect(page.getByTestId('micro').locator('.micro-line')).toHaveCount(2);
    await noHorizontalOverflow(lab);
    await page.getByTestId('micro-open').tap();
    await expect(page.getByTestId('iv-clear')).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('clock')).toHaveText('07:00');
    await page.getByTestId('play').tap();
    await expect(page.getByTestId('clock')).not.toHaveText('07:00');
    await page.getByTestId('play').tap();
    const strip = page.getByTestId('strip');
    const box = (await strip.boundingBox())!;
    await strip.tap({ position: { x: box.width / 4, y: box.height / 2 } });
    await expect(page.getByTestId('clock')).toHaveText(/^(05:5[5-9]|06:0[0-5])$/);
    await page.getByTestId('iv-clear').tap();
    await expect(page.getByTestId('iv-chip')).toBeHidden();
  });
});

test('画布接受捏合、拖动和轻点，旋转后仍可操作', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Playwright 的多指触摸走 Chromium CDP');
  await page.setViewportSize({ width: 390, height: 844 });
  await openWorld(page);
  const world = page.getByTestId('world');
  const client = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', ...points: Array<[number, number]>) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });

  const map = (await world.boundingBox())!;
  const x = Math.round(map.x + map.width / 2);
  const y = Math.round(map.y + map.height / 2);
  // 街区中心偏右下的建筑，地图中心本身是道路。
  const buildingX = Math.round(map.x + map.width * 0.57);
  const buildingY = Math.round(map.y + map.height * 0.58);
  const selection = page.locator('[data-testid="place-card"], [data-testid="person-card"]');
  await page.touchscreen.tap(buildingX, buildingY);
  await expect(selection).toHaveCount(1);
  const selectedName = selection.locator('.card-name');
  const before = await selectedName.innerText();
  const close = selection.locator('[data-testid="place-close"], [data-testid="unfollow"]');
  await close.tap();

  await touch('touchStart', [x, y]);
  await touch('touchMove', [x + 135, y + 78]);
  await touch('touchCancel');
  await expect(selection).toHaveCount(0);
  await expect.poll(async () => {
    await page.touchscreen.tap(buildingX, buildingY);
    const name = (await selectedName.allTextContents())[0] ?? '';
    if (name) await close.tap();
    return name;
  }).not.toBe(before);

  await page.getByTestId('camera-overview').tap();
  await touch('touchStart', [x - 24, y], [x + 24, y]);
  await touch('touchMove', [x - 85, y], [x + 85, y]);
  await touch('touchEnd');
  await expect(page.getByTestId('camera-street')).toHaveAttribute('aria-checked', 'true');
  await expect(selection).toHaveCount(0);

  const strip = (await page.getByTestId('strip').boundingBox())!;
  const stripY = Math.round(strip.y + 12);
  await touch('touchStart', [Math.round(strip.x + strip.width / 4), stripY]);
  await touch('touchMove', [Math.round(strip.x + strip.width * 0.75), stripY]);
  await touch('touchEnd');
  await expect(page.getByTestId('clock')).toHaveText(/^(17:5[7-9]|18:0[0-3])$/);

  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => (await world.boundingBox())!.width).toBeGreaterThan(800);
  await expect.poll(() => world.evaluate((canvas: HTMLCanvasElement) =>
    canvas.width === canvas.clientWidth && canvas.height === canvas.clientHeight,
  )).toBe(true);
  await page.getByTestId('camera-overview').tap();
  await expect(page.getByTestId('camera-overview')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('strip')).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ width: 932, height: 430 });
  await expect(page.getByTestId('about')).toBeInViewport({ ratio: 1 });
  expect((await world.boundingBox())!.width).toBeLessThan(932);

  await page.setViewportSize({ width: 568, height: 320 });
  expect((await world.boundingBox())!.height).toBeGreaterThanOrEqual(148);
  await page.getByTestId('people-toggle').tap();
  await page.getByTestId('people').locator('.person-row').first().tap();
  await expect(page.getByTestId('doing')).toBeInViewport();
  await page.getByTestId('unfollow').tap();
  await page.getByTestId('play').tap();
  await expect(page.getByTestId('play')).toHaveAttribute('title', /暂停/);
});
