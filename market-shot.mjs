import { chromium } from 'playwright';
const base = 'https://apiflow.aogroupai.com';
const out = '/workspace/apiflow-deploy/market-rename-';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const scan = async (page, tag) => {
  const t = await page.evaluate(() => document.body.innerText);
  const old = (t.match(/资源市场|資源市場/g) || []).length;
  const neu = (t.match(/号台市场/g) || []).length;
  console.log(tag, 'title=', await page.title(), 'old=', old, 'new=', neu);
};
const login = async (page, user, pw) => {
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[autocomplete="username"]', user);
  await page.fill('input[autocomplete="current-password"]', pw);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/account**', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
};
for (const [name, vp] of [['desktop', { width: 1440, height: 1000 }], ['mobile', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  for (const [p, fn] of [['/', 'home'], ['/market', 'market'], ['/how-it-works', 'how'], ['/nope-404', '404']]) {
    await page.goto(base + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await scan(page, name + ' ' + p);
    await page.screenshot({ path: out + fn + '-' + name + '.png' });
    if (name === 'mobile') {
      const btn = await page.$('.mobile-menu-btn');
      if (btn && await btn.isVisible()) {
        await btn.click(); await page.waitForTimeout(600);
        const ml = await page.$$eval('.mobile-menu-panel a', els => els.map(e => e.textContent.trim()));
        console.log('mobile menu', p, JSON.stringify(ml));
        await page.screenshot({ path: out + fn + '-mobile-menu.png' });
      }
    }
  }
  await login(page, 'demo@aiflow.cn', 'demo1234');
  for (const [p, fn] of [['/account', 'logged-account'], ['/account/requests', 'logged-requests'], ['/account/resources', 'logged-resources']]) {
    await page.goto(base + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await scan(page, name + ' demo ' + p);
    await page.screenshot({ path: out + fn + '-' + name + '.png', fullPage: true });
  }
  const detail = await page.goto(base + '/market', { waitUntil: 'networkidle' });
  const href = await page.$$eval('a[href^="/market/"]', els => els.map(e => e.getAttribute('href')));
  if (href[0]) {
    await page.goto(base + href[0], { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await scan(page, name + ' detail ' + href[0]);
    await page.screenshot({ path: out + 'detail-' + name + '.png' });
  }
  await ctx.close();
}
// languages
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
for (const lang of ['en', 'ja', 'es']) {
  await page.goto(base + '/market', { waitUntil: 'networkidle' });
  await page.evaluate((l) => localStorage.setItem('apiflow-language', l), lang);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const nav = await page.$$eval('a[href="/market"]', els => els.map(e => e.textContent.trim()));
  const kicker = await page.evaluate(() => document.documentElement.lang + ' | ' + (document.querySelector('h1')?.textContent || ''));
  console.log('lang', lang, 'storage check', JSON.stringify(nav), kicker, 'title', await page.title());
  await page.screenshot({ path: out + 'lang-' + lang + '-market.png' });
}
await ctx.close();
await browser.close();
