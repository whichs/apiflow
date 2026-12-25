import { chromium } from 'playwright';
const base = 'https://apiflow.aogroupai.com';
const out = '/workspace/apiflow-deploy/market-rename-';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const scan = async (page, tag) => {
  const t = await page.evaluate(() => document.body.innerText);
  console.log(tag, 'old=', (t.match(/资源市场|資源市場/g) || []).length, 'new=', (t.match(/号台市场/g) || []).length, 'hits=', JSON.stringify((t.match(/[^\\n]*(资源市场|号台市场)[^\\n]*/g) || []).slice(0, 12)));
};
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
await page.goto(base + '/market', { waitUntil: 'networkidle' });
const href = await page.$$eval('a[href^="/resources/"]', els => els.map(e => e.getAttribute('href')));
console.log('detail links', href.slice(0, 3));
if (href[0]) {
  await page.goto(base + href[0], { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await scan(page, 'detail');
  await page.screenshot({ path: out + 'detail-desktop.png' });
}
await page.goto(base + '/login', { waitUntil: 'networkidle' });
await page.fill('input[autocomplete="username"]', 'admin@aiflow.cn');
await page.fill('input[autocomplete="current-password"]', 'admin1234');
await page.click('button[type="submit"]');
await page.waitForURL('**/account**', { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1500);
for (const p of ['/admin', '/rates', '/list', '/account']) {
  await page.goto(base + p, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await scan(page, 'admin-login ' + p + ' url=' + page.url());
  await page.screenshot({ path: out + 'admin-' + p.slice(1) + '.png', fullPage: true });
}
await ctx.close();
for (const lang of ['en', 'ja', 'ko', 'es', 'fr', 'ru', 'vi', 'id']) {
  const c = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await c.addInitScript((l) => localStorage.setItem('aiflow_language', l), lang);
  const pg = await c.newPage();
  await pg.goto(base + '/market', { waitUntil: 'networkidle' });
  await pg.waitForTimeout(800);
  const nav = await pg.$$eval('a[href="/market"]', els => els.map(e => e.textContent.trim()));
  const kicker = await pg.evaluate(() => (document.querySelector('.kicker, .eyebrow, [class*=kicker]')?.textContent || '').trim());
  console.log('lang', lang, 'htmlLang', await pg.evaluate(() => document.documentElement.lang), 'nav', JSON.stringify(nav), 'kicker', kicker);
  await pg.screenshot({ path: out + 'lang-' + lang + '-market.png' });
  await c.close();
}
await browser.close();
