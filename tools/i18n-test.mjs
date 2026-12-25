import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const log = [];
const errors = [];
const check = (name, cond, extra = '') => {
  log.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) throw new Error(`Assertion failed: ${name} ${extra}`);
};

const languageChecks = [
  { code: 'zh-CN', htmlLang: 'zh-CN', nav: '资源市场', title: 'APIFLOW · 统一 AI 资源交易前台' },
  { code: 'en', htmlLang: 'en', nav: 'Resource Market', title: 'APIFLOW · Unified AI Resource Exchange' },
  { code: 'ja', htmlLang: 'ja', nav: 'リソース市場', title: 'APIFLOW · 統合AIリソース取引プラットフォーム' },
  { code: 'ko', htmlLang: 'ko', nav: '리소스 시장', title: 'APIFLOW · 통합 AI 리소스 거래 플랫폼' },
  { code: 'es', htmlLang: 'es', nav: 'Mercado de recursos', title: 'APIFLOW · Mercado Unificado de Recursos de IA' },
  { code: 'fr', htmlLang: 'fr', nav: 'Marché des ressources', title: "APIFLOW · Plateforme unifiée d'échange de ressources IA" },
  { code: 'ru', htmlLang: 'ru', nav: 'Рынок ресурсов', title: 'APIFLOW · Единая платформа обмена AI-ресурсами' },
  { code: 'vi', htmlLang: 'vi', nav: 'Thị trường tài nguyên', title: 'APIFLOW · Nền tảng giao dịch tài nguyên AI thống nhất' },
  { code: 'id', htmlLang: 'id', nav: 'Pasar Sumber Daya', title: 'APIFLOW · Platform Perdagangan Sumber Daya AI Terpadu' },
];

function wire(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
}

// Desktop switching across all nine languages, plus persistence and route retention.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  wire(page);
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  const select = page.locator('.header-language select');
  check('language switcher is visible in desktop header', await select.isVisible());
  check('language switcher exposes nine languages', (await select.locator('option').count()) === 9);
  check('default language is Simplified Chinese', (await select.inputValue()) === 'zh-CN');
  check('brand wordmark is APIFLOW', (await page.locator('.brand-link .brand-name').innerText()) === 'APIFLOW');
  check('brand icon uses the APIFLOW mark', ((await page.locator('.brand-link img.logo-mark').getAttribute('src')) || '').includes('apiflow-mark.png'));

  for (const item of languageChecks) {
    await select.selectOption(item.code);
    await page.waitForFunction((lang) => document.documentElement.lang === lang, item.htmlLang);
    await page.waitForTimeout(180);
    check(`switch to ${item.code} updates select`, (await select.inputValue()) === item.code);
    check(`switch to ${item.code} updates title`, (await page.title()) === item.title);
    check(
      `switch to ${item.code} updates navigation`,
      (await page.locator('.primary-nav').innerText()).includes(item.nav),
    );
  }

  await select.selectOption('en');
  await page.waitForTimeout(250);
  const h1 = (await page.locator('h1').first().innerText()).replace(/\s+/g, ' ');
  check('English hero headline is natural', h1.includes('Every AI resource') && h1.includes('Find the best price'));
  await page.screenshot({ path: 'docs/screenshots/home-en.png' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  check('language persists after reload', (await page.locator('.header-language select').inputValue()) === 'en');
  check('English title persists after reload', (await page.title()) === 'APIFLOW · Unified AI Resource Exchange');

  // Switching on a protected page keeps the route and the signed-in session.
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.locator('.demo-role-item').last().click();
  await page.waitForURL('**/account');
  await page.goto(base + '/admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await page.locator('.header-language select').selectOption('en');
  await page.waitForTimeout(350);
  check('language switch keeps admin route', page.url().endsWith('/admin'));
  check('admin page is translated', (await page.locator('h1').first().innerText()).trim() === 'Admin Console');
  check('session persists after language switch', await page.locator('.user-chip').isVisible());
  await page.screenshot({ path: 'docs/screenshots/admin-en.png' });
  await ctx.close();
}

// Query-string locale and keeping the query in sync while switching.
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  wire(page);
  await page.goto(base + '/?lang=fr', { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  check('?lang=fr selects French', (await page.locator('.header-language select').inputValue()) === 'fr');
  check('?lang=fr renders French navigation', (await page.locator('.primary-nav').innerText()).includes('Marché des ressources'));
  await page.locator('.header-language select').selectOption('en');
  await page.waitForTimeout(350);
  check('switching updates the lang query parameter', page.url().includes('lang=en'));
  await ctx.close();
}

// Mobile: language selector lives in the mobile menu.
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const page = await ctx.newPage();
  wire(page);
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  check('header language switcher is hidden on mobile', !(await page.locator('.header-language').isVisible()));
  await page.locator('.mobile-menu-btn').click();
  await page.waitForTimeout(180);
  const mobileSelect = page.locator('.mobile-language-row select');
  check('mobile menu exposes the language switcher', await mobileSelect.isVisible());
  await mobileSelect.selectOption('en');
  await page.waitForTimeout(350);
  check('mobile language switch updates html lang', (await page.locator('html').getAttribute('lang')) === 'en');
  check('mobile hero is in English', (await page.locator('h1').first().innerText()).includes('Every AI resource'));
  await page.locator('.mobile-menu-btn').click();
  await page.waitForTimeout(180);
  check('mobile language selection is reflected in the menu', (await page.locator('.mobile-language-row select').inputValue()) === 'en');
  await page.screenshot({ path: 'docs/screenshots/home-en-mobile.png' });
  await ctx.close();
}

console.log(log.join('\n'));
console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
