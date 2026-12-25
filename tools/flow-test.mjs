import { chromium } from 'playwright';
const base = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await ctx.newPage();
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
const log = [];
const check = (name, cond, extra='') => { log.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); if (!cond) throw new Error(`Assertion failed: ${name} ${extra}`); };
const shot = async (name, full=false) => page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: full });

// Login as demo
await page.goto(base + '/login', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /一键进入体验账号/ }).click();
await page.waitForURL('**/account');
check('demo login redirects to account', page.url().endsWith('/account'));
await page.waitForTimeout(300);
await shot('account-overview-desktop');
await shot('account-overview-full', true);

// Account resources
await page.goto(base + '/account/resources', { waitUntil: 'networkidle' });
check('my resources seeded', (await page.locator('.owned-resource-card').count()) === 3, `count=${await page.locator('.owned-resource-card').count()}`);
await shot('account-resources-desktop');
// open edit modal on first resource, check price field, cancel
await page.locator('.owned-resource-card').first().getByRole('button', { name: /编辑报价/ }).click();
await page.waitForTimeout(200);
check('edit resource modal opens', await page.getByRole('dialog').isVisible());
await shot('account-edit-modal');
await page.getByRole('dialog').getByRole('button', { name: '取消' }).click();

// Requests: confirm first incoming
await page.goto(base + '/account/requests', { waitUntil: 'networkidle' });
const incomingCount = await page.locator('.request-card').count();
check('incoming requests visible', incomingCount >= 2, `count=${incomingCount}`);
await page.getByRole('button', { name: /确认合作/ }).first().click();
await page.waitForTimeout(350);
check('request confirm updates state', (await page.locator('.request-card').first().innerText()).includes('已确认'));
await shot('account-requests-desktop');

// Earnings and withdrawal
await page.goto(base + '/account/earnings', { waitUntil: 'networkidle' });
check('earnings page has data', (await page.locator('.data-table tbody tr').count()) >= 4);
await shot('account-earnings-desktop');
await page.getByRole('button', { name: /申请提现/ }).click();
await page.waitForTimeout(200);
await page.getByRole('dialog').getByLabel('提现金额').fill('100');
await shot('account-withdraw-modal');
await page.getByRole('dialog').getByRole('button', { name: /提交提现申请/ }).click();
await page.waitForTimeout(400);
check('withdraw modal closes', (await page.getByRole('dialog').count()) === 0);
check('withdraw toast shown', (await page.locator('.toast').last().innerText()).includes('提现申请已提交'));

// Referrals
await page.goto(base + '/account/referrals', { waitUntil: 'networkidle' });
check('invite link present', (await page.locator('.invite-link').innerText()).includes('?ref=APIFLOW88'));
await shot('account-referrals-desktop');

// Notifications
await page.goto(base + '/account/notifications', { waitUntil: 'networkidle' });
check('notifications visible', (await page.locator('.notification-item').count()) >= 4);
check('unread badge exists', (await page.locator('.count-dot').count()) > 0);
await shot('account-notifications-desktop');

// Settings
await page.goto(base + '/account/settings', { waitUntil: 'networkidle' });
check('settings wallet populated', (await page.getByLabel('USDT TRC20 钱包地址').inputValue()).startsWith('T'));
await shot('account-settings-desktop');

// Reseller (demo qualified)
await page.goto(base + '/reseller', { waitUntil: 'networkidle' });
check('reseller eligibility met', (await page.locator('.agent-progress-meta').innerText()).includes('已达到申请条件'));
await shot('reseller-desktop');

// Listing flow: API channel preselected
await page.goto(base + '/supplier/list?type=api&channel=gpt-openai', { waitUntil: 'networkidle' });
await page.waitForTimeout(200);
check('listing step 1 visible', await page.getByRole('heading', { name: '选择类型与渠道' }).isVisible());
await shot('listing-step1');
await page.getByRole('button', { name: /下一步：填写报价与规则/ }).click();
await page.waitForTimeout(200);
check('listing step 2 visible', await page.getByRole('heading', { name: '填写报价与规则' }).isVisible());
await shot('listing-step2');
await page.getByRole('button', { name: /下一步：提交凭证/ }).click();
await page.waitForTimeout(200);
check('listing step 3 visible', await page.getByRole('heading', { name: '提交凭证并确认' }).isVisible());
await shot('listing-step3');
await page.getByPlaceholder(/粘贴 API Key/).fill('sk-demo-listing-key-123456789');
await page.locator('.checkbox-label input[type=checkbox]').check();
await page.getByRole('button', { name: /提交并上架/ }).click();
await page.waitForURL('**/account/resources');
await page.waitForTimeout(500);
const ownedAfter = await page.locator('.owned-resource-card').count();
check('new API resource appears in my resources', ownedAfter === 4, `count=${ownedAfter}`);
check('new API resource listed', (await page.locator('.owned-resource-card').first().innerText()).includes('开放报价'));
await shot('account-resources-after-create');

// Listing flow: station without URL should review
await page.goto(base + '/supplier/list?type=station&channel=Claude', { waitUntil: 'networkidle' });
await page.waitForTimeout(200);
await page.getByRole('button', { name: /下一步：填写报价与规则/ }).click();
await page.waitForTimeout(150);
await page.getByRole('button', { name: /下一步：提交凭证/ }).click();
await page.waitForTimeout(150);
await page.getByPlaceholder(/填写账号、会话或授权信息/).fill('claude-demo-session-credential-123456');
await page.locator('.checkbox-label input[type=checkbox]').check();
await page.getByRole('button', { name: /提交并进入审核/ }).click();
await page.waitForURL('**/account/resources');
await page.waitForTimeout(400);
check('station without url enters review', (await page.locator('.owned-resource-card').first().innerText()).includes('审核中'));

// Detail inquiry from logged-in demo to another supplier
await page.goto(base + '/resources/station-claude-tmdapi', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /发起合作/ }).first().click();
await page.waitForTimeout(200);
const dialog = page.getByRole('dialog');
await dialog.getByLabel(/期望数量/).fill('10,000 刀');
await dialog.getByLabel(/联系方式/).fill('@zhouyuan_ai');
await dialog.getByLabel(/备注/).fill('希望确认 F5 号源的交付节奏。');
await shot('detail-inquiry-modal');
await dialog.getByRole('button', { name: /提交合作申请/ }).click();
await page.waitForURL('**/account/requests');
await page.waitForTimeout(400);
check('new outgoing request created', (await page.locator('.request-card').count()) >= 1);
await page.getByRole('tab', { name: /我发起的/ }).click();
await page.waitForTimeout(200);
check('outgoing request visible', (await page.locator('.request-card').first().innerText()).includes('Claude-Tmdapi'));

// Market filters and search
await page.goto(base + '/market', { waitUntil: 'networkidle' });
await page.getByRole('tab', { name: /API 额度/ }).click();
await page.waitForTimeout(200);
check('API tab selected', (await page.locator('.type-tab.is-active').innerText()).includes('API 额度'));
await page.getByRole('searchbox').first().fill('Claude');
await page.waitForTimeout(250);
check('search filters resources', (await page.locator('.resource-card').count()) > 0 && (await page.locator('.resource-card').count()) < 26);
await page.getByRole('button', { name: /重置筛选/ }).click();
await page.waitForTimeout(250);
check('reset restores all', (await page.locator('.results-head').innerText()).includes('35 / 35'));

// Register via invite in separate context and verify referral binding
const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const p2 = await ctx2.newPage();
await p2.goto(base + '/register?ref=APIFLOW88', { waitUntil: 'networkidle' });
check('invite banner shown', await p2.locator('.invite-banner').isVisible());
await p2.getByPlaceholder('用于合作记录与资源展示').fill('测试供给方');
await p2.getByPlaceholder('name@example.com 或 13800001234').fill('newuser@example.com');
await p2.locator('input[placeholder="至少 6 位"]').fill('test1234');
await p2.locator('input[placeholder="再次输入密码"]').fill('test1234');
await p2.locator('.checkbox-label input[type=checkbox]').check();
await p2.getByRole('button', { name: /创建账户/ }).click();
await p2.waitForURL('**/account');
await p2.waitForTimeout(350);
check('new user registered and logged in', (await p2.locator('.account-user-top').innerText()).includes('测试供给方'));
await p2.screenshot({ path: 'docs/screenshots/account-new-user.png' });
// logout then demo login to confirm referral record
await p2.getByRole('navigation', { name: '个人中心导航' }).getByRole('link', { name: '账户设置' }).click();
await p2.waitForTimeout(200);
await p2.getByRole('button', { name: /退出登录/ }).click();
await p2.waitForURL('**/');
await p2.goto(base + '/login', { waitUntil: 'networkidle' });
await p2.getByRole('button', { name: /一键进入体验账号/ }).click();
await p2.waitForURL('**/account');
await p2.goto(base + '/account/referrals', { waitUntil: 'networkidle' });
check('referral registered invitee appears', (await p2.locator('.data-table').innerText()).includes('测试供给方'));

// Mobile account check
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await mctx.addInitScript(() => {
  // auto-login demo by reading existing storage is not possible in a fresh context; use UI.
});
const mp = await mctx.newPage();
await mp.goto(base + '/login', { waitUntil: 'networkidle' });
await mp.getByRole('button', { name: /一键进入体验账号/ }).click();
await mp.waitForURL('**/account');
await mp.waitForTimeout(300);
const msw = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
check('mobile account no overflow', msw.sw <= msw.iw + 1, JSON.stringify(msw));
await mp.screenshot({ path: 'docs/screenshots/account-mobile.png' });
await mp.goto(base + '/account/earnings', { waitUntil: 'networkidle' });
await mp.waitForTimeout(250);
await mp.screenshot({ path: 'docs/screenshots/account-earnings-mobile.png', fullPage: true });

console.log(log.join('\n'));
console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
