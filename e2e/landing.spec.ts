import { expect, test } from '@playwright/test';

// 落地页（D100、D101）：中英两种语言，入口指向新版，经典版指向实验记录，视频（或还没做好时的说明）在页上
test('落地页：首屏、入口、视频、结果；切到英文再切回来', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?lang=zh');
  await expect(page.locator('.hero h1')).toContainText('分叉的小社会');
  await expect(page.locator('.hero .btn.primary')).toHaveAttribute('href', /5320\/|\/app\//);
  await expect(page.locator('a[href$="/docs/experiments/20260929-classic-cases.md"]')).toHaveCount(1);
  await expect(page.locator('#video .video-frame')).toBeVisible();
  await expect(page.locator('#video video')).toHaveAttribute('src', /microcity-intro(\.|-[a-zA-Z0-9_]{6,}\.)mp4/); // 中文页放中文版（开发时原名，构建后带哈希）
  expect(await page.locator('.feature').count()).toBeGreaterThanOrEqual(6);
  expect(await page.locator('.finding').count()).toBe(4);
  await expect(page.locator('.finding').first()).toContainText('%');
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/[—–]/);
  await page.locator('.lang').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.hero h1')).toContainText('pause, rewind and fork');
  await expect(page.locator('#results')).toContainText('held in all three runs');
  // 英文页放英文版的片子
  await expect(page.locator('#video video')).toHaveAttribute('src', /microcity-intro-en/);
  // 选过的语言会记住（链接里没有 lang 的时候）
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.lang').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  expect(errors).toEqual([]);
});
