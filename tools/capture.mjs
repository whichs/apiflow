import { chromium } from 'playwright';
const base = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
const shot = async (name, full = false) => { await page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: full }); };
const go = async (path) => { await page.goto(base + path, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(350); };

await go('/');
await shot('home-desktop');
await page.screenshot({ path: 'docs/screenshots/home-full.png', fullPage: true });

await go('/market');
await shot('market-desktop');
await page.screenshot({ path: 'docs/screenshots/market-full.png', fullPage: true });

await go('/resources/station-gemini-g1');
await shot('detail-station-desktop');
await page.screenshot({ path: 'docs/screenshots/detail-station-full.png', fullPage: true });

await go('/resources/api-claude-anthropic');
await shot('detail-api-desktop');

await go('/rates');
await shot('rates-desktop');
await page.locator('.rate-tab').nth(1).click();
await page.waitForTimeout(250);
await shot('rates-station-desktop');

await go('/help');
await shot('help-desktop');
await page.screenshot({ path: 'docs/screenshots/help-full.png', fullPage: true });

await go('/login');
await shot('login-desktop');

await go('/register');
await shot('register-desktop');

const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const mp = await mctx.newPage();
mp.on('console', m => { if (m.type() === 'error') errors.push(`mobile console: ${m.text()}`); });
mp.on('pageerror', e => errors.push(`mobile pageerror: ${e.message}`));
const mshot = async (name, full = false) => { await mp.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: full }); };
const mgo = async (path) => { await mp.goto(base + path, { waitUntil: 'networkidle' }); await mp.evaluate(() => document.fonts.ready); await mp.waitForTimeout(350); };
const overflow = async (label) => {
  const data = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, body: document.body.scrollWidth }));
  if (data.sw > data.iw + 1) errors.push(`mobile overflow ${label}: ${JSON.stringify(data)}`);
  return data;
};

await mgo('/');
await mshot('home-mobile');
await overflow('home');
await mp.screenshot({ path: 'docs/screenshots/home-mobile-full.png', fullPage: true });

await mgo('/market');
await mshot('market-mobile');
await overflow('market');

await mgo('/resources/station-gemini-g1');
await mshot('detail-mobile');
await overflow('detail');

await mgo('/rates');
await mshot('rates-mobile');
await overflow('rates');

await mgo('/login');
await mshot('login-mobile');
await overflow('login');

await mgo('/');
await mp.locator('.mobile-menu-btn').click();
await mp.waitForTimeout(250);
await mshot('mobile-menu');
await overflow('mobile menu');

console.log(JSON.stringify({ errors }, null, 2));
await browser.close();
