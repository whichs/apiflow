import { chromium } from 'playwright';

const OUT = '/workspace/apiflow-diagram-impl';
const base = 'http://127.0.0.1:4177';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
page.on('pageerror', (err) => console.log('PAGEERROR', err.message));

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  console.log('shot', name);
}

async function logout() {
  await page.evaluate(() => {
    const raw = localStorage.getItem('aiflow_state_v4');
    if (!raw) return;
    const state = JSON.parse(raw);
    state.currentUserId = null;
    localStorage.setItem('aiflow_state_v4', JSON.stringify(state));
  });
}

async function loginAs(kind) {
  await logout();
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  if (kind === 'supplier') await page.getByRole('button', { name: '一键进入体验账号' }).click();
  if (kind === 'buyer') await page.locator('.demo-role-item').filter({ hasText: '许宁' }).click();
  if (kind === 'admin') await page.locator('.demo-role-item').filter({ hasText: '平台管理员' }).click();
  await page.waitForTimeout(1000);
  const user = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('aiflow_state_v4') || '{}');
    const u = (state.users || []).find((x) => x.id === state.currentUserId);
    return u ? { id: u.id, roles: u.roles, name: u.name } : null;
  });
  console.log('logged', kind, user, page.url());
}

await page.goto(base + '/');
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });

await loginAs('buyer');
// favorite demo-owned resource so status notify can fire
await page.goto(base + '/resources/station-gemini-liangxu', { waitUntil: 'networkidle' });
const fav = page.getByRole('button', { name: /收藏|已收藏/ }).first();
if (await fav.count()) {
  const t = await fav.innerText();
  if (!t.includes('已收藏')) await fav.click();
  await page.waitForTimeout(400);
}
console.log('favorites', await page.evaluate(() => JSON.parse(localStorage.getItem('aiflow_state_v4')).userFavorites));

await loginAs('supplier');
await page.goto(base + '/account/resources', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await shot('11-supplier-resources');
// open first row actions menu
const menuBtn = page.locator('.row-actions-trigger, button[aria-haspopup="menu"], button').filter({ hasText: '…' }).or(page.locator('button[aria-label*="操作"]')).first();
console.log('menu candidates', await page.locator('button[aria-label*="操作"]').count());
if (await page.locator('button[aria-label*="操作"]').count()) {
  await page.locator('button[aria-label*="操作"]').first().click();
  await page.waitForTimeout(300);
  await page.getByRole('menuitem', { name: '暂停展示' }).click();
  await page.waitForTimeout(800);
  console.log('PAUSED via menu');
} else {
  // fallback: mutate via store by dispatching through edit - use evaluate to call update by patching localStorage then reload is wrong
  // Instead click any visible Pause in menus by opening first ...
  const more = page.locator('td button').last();
  await more.click();
  await page.waitForTimeout(300);
  const pauseItem = page.getByText('暂停展示');
  console.log('pause item', await pauseItem.count());
  if (await pauseItem.count()) {
    await pauseItem.first().click();
    await page.waitForTimeout(800);
    console.log('PAUSED via last td button');
  }
}

const after = await page.evaluate(() => {
  const state = JSON.parse(localStorage.getItem('aiflow_state_v4') || '{}');
  return {
    marketEvents: state.marketEvents?.slice(0, 3),
    notifications: state.notifications?.filter((n) => n.title?.includes('收藏')).slice(0, 3),
    liangxu: state.resources?.find((r) => r.id === 'station-gemini-liangxu')?.status,
  };
});
console.log('AFTER', JSON.stringify(after, null, 2));

if (after.marketEvents?.[0]) {
  await page.goto(base + '/resources/' + after.marketEvents[0].resourceId, { waitUntil: 'networkidle' });
  await page.locator('.detail-market-card').scrollIntoViewIfNeeded();
  await shot('06b-detail-market-after-change');
}

await loginAs('admin');
await page.goto(base + '/admin', { waitUntil: 'networkidle' });
await page.waitForTimeout(1000);
await shot('08a-admin-overview');
console.log('admin body has 评级', (await page.locator('body').innerText()).includes('评级标签'));
console.log('tabs', await page.locator('.admin-tab').allInnerTexts());
const ratingTab = page.locator('.admin-tab', { hasText: '评级标签' });
if (await ratingTab.count()) {
  await ratingTab.click();
  await page.waitForTimeout(500);
  await page.locator('.admin-rating-layout form').first().locator('input.input').fill('报价透明');
  await page.locator('.admin-rating-layout form').first().locator('textarea').fill('表示该资源报价档位与单位公开可见，便于对照。');
  await page.locator('.admin-rating-layout form').first().getByRole('button', { name: /新增标签/ }).click();
  await page.waitForTimeout(800);
  await shot('08-admin-rating-tags');
  console.log('tags', await page.locator('.admin-rating-item').count());
} else {
  console.log('NO RATING TAB');
}

await loginAs('buyer');
await page.goto(base + '/account/notifications', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await shot('09-notifications-status');
const body = await page.locator('body').innerText();
console.log('HAS_STATUS_NOTIF', body.includes('收藏资源状态变化'));

await browser.close();
console.log('DONE');
