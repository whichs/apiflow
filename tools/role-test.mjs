import { chromium } from 'playwright';
const base = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
const log = [];
const check = (name, cond, extra = '') => {
  log.push(`${cond ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
  if (!cond) throw new Error(`Assertion failed: ${name} ${extra}`);
};
const shot = (name, full = false) => page.screenshot({ path: `docs/screenshots/${name}.png`, fullPage: full });
const toastText = async () => (await page.locator('.toast').last().innerText().catch(() => '')) || '';

async function logout() {
  await page.goto(base + '/account/settings', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /退出登录/ }).click();
  await page.waitForURL('**/');
  await page.waitForTimeout(250);
}
async function loginRole(name) {
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.locator('.demo-role-item').filter({ hasText: name }).click();
  await page.waitForURL('**/account');
  await page.waitForTimeout(300);
}
async function loginDefault() {
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /一键进入体验账号/ }).click();
  await page.waitForURL('**/account');
  await page.waitForTimeout(300);
}

// Guest route guards
await page.goto(base + '/admin', { waitUntil: 'networkidle' });
check('guest /admin redirects to login', page.url().includes('/login?next='));
await page.goto(base + '/supplier/list', { waitUntil: 'networkidle' });
check('guest /supplier/list redirects to login', page.url().includes('/login?next='));
await page.screenshot({ path: 'docs/screenshots/login-roles-desktop.png' });

// Demo supplier creates a station listing that needs review, and applies for reseller
await loginDefault();
await page.goto(base + '/supplier/list?type=station&channel=Claude', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /下一步：填写报价与规则/ }).click();
await page.waitForTimeout(180);
await page.getByRole('button', { name: /下一步：提交凭证/ }).click();
await page.waitForTimeout(180);
await page.getByPlaceholder(/填写账号、会话或授权信息/).fill('role-test-station-credential-123456');
await page.locator('.checkbox-label input[type=checkbox]').check();
await page.getByRole('button', { name: /提交并进入审核/ }).click();
await page.waitForURL('**/account/resources');
await page.waitForTimeout(350);
check('supplier can submit resource for review', (await page.locator('.owned-resource-card').first().innerText()).includes('审核中'));
await page.goto(base + '/reseller', { waitUntil: 'networkidle' });
await page.getByPlaceholder('例如：myaiflow').fill('demo-agency');
await page.getByRole('button', { name: /提交代理申请/ }).click();
await page.waitForTimeout(350);
check('eligible supplier submits reseller application', (await page.locator('.agent-form-state').innerText()).includes('申请已提交'));
await logout();

// Admin console
await loginRole('平台管理员');
check('admin header CTA is management console', (await page.locator('.header-cta').innerText()).includes('管理后台'));
await page.goto(base + '/admin', { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
check('admin page visible', (await page.getByRole('heading', { name: '管理后台' }).count()) > 0);
check('admin sees pending review count', (await page.locator('.admin-tab').filter({ hasText: '资源审核与风控' }).innerText()).includes('1'));
await shot('admin-overview-desktop');
await shot('admin-overview-full', true);

// Resource approve
await page.getByRole('tab', { name: /资源审核与风控/ }).click();
await page.waitForTimeout(200);
await shot('admin-resources-desktop');
await page.getByRole('button', { name: /^通过$/ }).first().click();
await page.waitForTimeout(350);
check('admin approves resource', (await toastText()).includes('资源状态已更新'));
check('approved resource shows live status', (await page.locator('.admin-table tbody tr').first().innerText()).includes('收量中'));

// User roles
await page.getByRole('tab', { name: /用户管理/ }).click();
await page.waitForTimeout(200);
await shot('admin-users-desktop');
const userSearch = page.getByPlaceholder('搜索昵称、邮箱、手机号、Telegram');
await userSearch.fill('林舟');
await page.waitForTimeout(200);
const linRow = page.locator('.admin-table tbody tr').filter({ hasText: '林舟' });
await linRow.getByRole('button', { name: /^编辑$/ }).click();
await page.waitForTimeout(180);
await page.getByRole('dialog').locator('.admin-role-option').filter({ hasText: '代理 / Reseller' }).locator('input').check();
await shot('admin-user-role-modal');
await page.getByRole('dialog').getByRole('button', { name: '保存修改' }).click();
await page.waitForTimeout(300);
check('admin updates user role to reseller', (await page.locator('.admin-table tbody tr').filter({ hasText: '林舟' }).innerText()).includes('代理 / Reseller'));

// Admin cannot remove own admin role
await userSearch.fill('平台管理员');
await page.waitForTimeout(200);
await page.locator('.admin-table tbody tr').filter({ hasText: '平台管理员' }).getByRole('button', { name: /^编辑$/ }).click();
await page.waitForTimeout(180);
await page.getByRole('dialog').locator('.admin-role-option').filter({ hasText: '管理员' }).locator('input').uncheck();
await page.getByRole('dialog').getByRole('button', { name: '保存修改' }).click();
await page.waitForTimeout(200);
const selfDemotionError = await page.getByRole('dialog').locator('.form-alert--error').innerText();
check('admin self-demotion is blocked', selfDemotionError.includes('不能移除自己的管理员身份') || selfDemotionError.includes('至少需要保留一个角色'), selfDemotionError);
await page.getByRole('dialog').getByRole('button', { name: '取消' }).click();

// Withdrawal review
await page.getByRole('tab', { name: /提现审核/ }).click();
await page.waitForTimeout(200);
await shot('admin-withdrawals-desktop');
check('processing withdrawal exists', (await page.getByRole('button', { name: /确认到账/ }).count()) === 1);
await page.getByRole('button', { name: /确认到账/ }).click();
await page.waitForTimeout(300);
check('admin processes withdrawal', (await toastText()).includes('提现已标记到账'));
check('withdrawal no longer pending', (await page.getByRole('button', { name: /确认到账/ }).count()) === 0);

// Reseller application review
await page.getByRole('tab', { name: /代理申请/ }).click();
await page.waitForTimeout(200);
await shot('admin-agents-desktop');
await page.getByRole('button', { name: /通过申请/ }).first().click();
await page.waitForTimeout(300);
check('admin approves reseller application', (await toastText()).includes('代理申请已通过'));
check('agent application no longer pending', (await page.getByRole('button', { name: /通过申请/ }).count()) === 0);

// Audit tab
await page.getByRole('tab', { name: /风控与日志/ }).click();
await page.waitForTimeout(200);
check('audit log records admin action', (await page.locator('.audit-log-list').innerText()).includes('通过资源审核'));
await shot('admin-audit-desktop');
await logout();

// Pure demander account
await loginRole('许宁');
await page.waitForTimeout(250);
check('demander role label shown', (await page.locator('.account-role-row').innerText()).includes('需求方'));
check('demander nav hides supplier resources', !(await page.locator('.account-nav').innerText()).includes('我的资源'));
check('demander CTA is market', (await page.locator('.header-cta').innerText()).includes('浏览市场'));
await shot('demander-overview-desktop');
await page.goto(base + '/account/resources', { waitUntil: 'networkidle' });
check('demander blocked from supplier resources', (await page.locator('.role-required').innerText()).includes('需要「供给方」身份'));
await page.goto(base + '/account/requests', { waitUntil: 'networkidle' });
check('demander sees only own request tab', (await page.locator('.request-tab').count()) === 1);
await page.screenshot({ path: 'docs/screenshots/demander-requests-desktop.png' });
await page.goto(base + '/account/settings', { waitUntil: 'networkidle' });
await shot('account-settings-roles', true);
check('demander can self-activate supplier role', await page.getByRole('button', { name: /开通供给方身份/ }).isVisible());
await page.getByRole('button', { name: /开通供给方身份/ }).click();
await page.waitForTimeout(350);
check('supplier nav appears after activation', (await page.locator('.account-nav').innerText()).includes('我的资源'));
check('supplier role card now removable', await page.getByRole('button', { name: /移除供给方身份/ }).isVisible());
await page.goto(base + '/supplier/list', { waitUntil: 'networkidle' });
check('newly enabled supplier can enter listing', (await page.getByRole('heading', { name: '选择类型与渠道' }).count()) > 0);
await logout();

// Reseller workspace
await loginRole('闻溪');
await page.goto(base + '/reseller', { waitUntil: 'networkidle' });
await page.waitForTimeout(300);
check('reseller workspace visible', await page.locator('#reseller-workspace').isVisible());
const workspaceText = await page.locator('#reseller-workspace').innerText();
check('reseller site shown', workspaceText.includes('wenxi-ai.aiflow.site'));
check('reseller customer shown', workspaceText.includes('许宁'));
const markupInput = page.getByLabel('代理加价比例');
check('reseller markup prefilled', (await markupInput.inputValue()) === '12');
await markupInput.fill('15');
await page.getByRole('button', { name: '保存费率' }).click();
await page.waitForTimeout(300);
check('reseller markup saved', (await page.locator('#reseller-workspace').innerText()).includes('当前加价 15%'));
await shot('reseller-workspace-desktop');

console.log(log.join('\n'));
console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
