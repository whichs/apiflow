import { chromium } from 'playwright';
const base = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const log = [];
const errors = [];
const check = (n, c, e = '') => { log.push(`${c ? 'PASS' : 'FAIL'} ${n}${e ? ' — ' + e : ''}`); if (!c) throw new Error(`${n} ${e}`); };

async function newPage(opts = { viewport: { width: 1440, height: 1000 } }) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  return { ctx, page };
}
async function loginAs(page, name) {
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.locator('.demo-role-item').filter({ hasText: name }).click();
  await page.waitForURL('**/account');
  await page.waitForTimeout(250);
}
async function logout(page) {
  await page.goto(base + '/account/settings', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /退出登录/ }).click();
  await page.waitForURL('**/');
  await page.waitForTimeout(200);
}

// Registration with demander-only role selection
{
  const { ctx, page } = await newPage();
  await page.goto(base + '/register', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('用于合作记录与资源展示').fill('新需求方');
  await page.getByPlaceholder('name@example.com 或 13800001234').fill('newdemander@example.com');
  await page.locator('input[placeholder="至少 6 位"]').fill('test1234');
  await page.locator('input[placeholder="再次输入密码"]').fill('test1234');
  await page.locator('.role-pick-card').filter({ hasText: '供给方' }).locator('input').uncheck();
  check('register role picker can select demander only', !(await page.locator('.role-pick-card').filter({ hasText: '供给方' }).locator('input').isChecked()));
  await page.locator('.checkbox-label input[type=checkbox]').check();
  await page.getByRole('button', { name: /创建账户/ }).click();
  await page.waitForURL('**/account');
  await page.waitForTimeout(250);
  check('registered pure demander lands in account', page.url().endsWith('/account'));
  check('registered pure demander cannot see supplier nav', !(await page.locator('.account-nav').innerText()).includes('我的资源'));
  await page.goto(base + '/account/settings', { waitUntil: 'networkidle' });
  check('new demander can self-activate supplier', await page.getByRole('button', { name: /开通供给方身份/ }).isVisible());
  await ctx.close();
}

// Admin full user CRUD
{
  const { ctx, page } = await newPage();
  await loginAs(page, '平台管理员');
  await page.goto(base + '/admin', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /用户管理/ }).click();
  await page.waitForTimeout(200);

  // Create
  await page.getByRole('button', { name: /新增用户/ }).click();
  await page.waitForTimeout(150);
  let dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('用户显示名称').fill('临时测试用户');
  await dialog.getByPlaceholder('设置登录密码').fill('temp1234');
  await dialog.getByPlaceholder('name@example.com').fill('tempuser@example.com');
  await dialog.getByPlaceholder('@username').fill('@temp_user');
  await dialog.locator('.admin-role-option').filter({ hasText: '供给方' }).locator('input').check();
  check('admin create form includes role choices', await dialog.locator('.admin-role-option').count() === 4);
  await dialog.getByRole('button', { name: /创建用户/ }).click();
  await page.waitForTimeout(300);
  check('admin creates a user', (await page.locator('.toast').last().innerText()).includes('用户已创建'));
  let row = page.locator('.admin-table tbody tr').filter({ hasText: '临时测试用户' });
  check('created user appears in list', (await row.count()) === 1);
  check('created user has selected roles', (await row.innerText()).includes('供给方') && (await row.innerText()).includes('需求方'));
  await page.screenshot({ path: 'docs/screenshots/admin-users-crud.png' });

  // Read detail
  await row.getByRole('button', { name: /详情/ }).click();
  await page.waitForTimeout(200);
  dialog = page.getByRole('dialog');
  check('admin can view user detail', (await dialog.innerText()).includes('用户详情') && (await dialog.innerText()).includes('tempuser@example.com'));
  await page.screenshot({ path: 'docs/screenshots/admin-user-detail.png' });
  await dialog.getByRole('button', { name: '关闭', exact: true }).click();
  await page.waitForTimeout(120);

  // Update name and password
  row = page.locator('.admin-table tbody tr').filter({ hasText: '临时测试用户' });
  await row.getByRole('button', { name: /^编辑$/ }).click();
  await page.waitForTimeout(180);
  dialog = page.getByRole('dialog');
  await dialog.locator('.input').first().fill('临时用户已改');
  await dialog.getByPlaceholder('输入新密码（至少 6 位）').fill('newpass123');
  await dialog.getByRole('button', { name: '保存修改' }).click();
  await page.waitForTimeout(300);
  check('admin edits user name and password', (await page.locator('.toast').last().innerText()).includes('用户资料已保存'));
  const editedRow = page.locator('.admin-table tbody tr').filter({ hasText: '临时用户已改' });
  check('edited user appears in list', (await editedRow.count()) === 1);

  // Delete
  await editedRow.getByRole('button', { name: /删除/ }).click();
  await page.waitForTimeout(180);
  dialog = page.getByRole('dialog');
  check('delete confirmation shows impact', (await dialog.innerText()).includes('此操作不可撤销'));
  await dialog.getByRole('button', { name: '确认删除' }).click();
  await page.waitForTimeout(300);
  check('admin deletes user', (await page.locator('.toast').last().innerText()).includes('关联数据已删除'));
  check('deleted user removed from list', (await page.locator('.admin-table tbody tr').filter({ hasText: '临时用户已改' }).count()) === 0);

  // Deleted account cannot log in
  await logout(page);
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.getByLabel('邮箱或手机号').fill('tempuser@example.com');
  await page.locator('input[aria-label="密码"]').fill('newpass123');
  await page.getByRole('button', { name: /登录账户/ }).click();
  await page.waitForTimeout(250);
  check('deleted account cannot log in', (await page.locator('.form-alert--error').innerText()).includes('账号不存在'));
  await ctx.close();
}

// Admin disables a user; disabled account cannot log in
{
  const { ctx, page } = await newPage();
  await loginAs(page, '平台管理员');
  await page.goto(base + '/admin', { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /用户管理/ }).click();
  await page.waitForTimeout(200);
  await page.getByPlaceholder('搜索昵称、邮箱、手机号、Telegram').fill('顾清和');
  await page.waitForTimeout(200);
  await page.locator('.admin-table tbody tr').filter({ hasText: '顾清和' }).getByRole('button', { name: /^编辑$/ }).click();
  await page.waitForTimeout(160);
  await page.getByRole('dialog').getByRole('button', { name: '停用账户' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '保存修改' }).click();
  await page.waitForTimeout(300);
  check('admin can disable a user', (await page.locator('.admin-table tbody tr').filter({ hasText: '顾清和' }).innerText()).includes('已停用'));
  await logout(page);
  await page.goto(base + '/login', { waitUntil: 'networkidle' });
  await page.getByLabel('邮箱或手机号').fill('guqinghe@example.com');
  await page.locator('input[aria-label="密码"]').fill('seed1234');
  await page.getByRole('button', { name: /登录账户/ }).click();
  await page.waitForTimeout(250);
  check('disabled user login is blocked', (await page.locator('.form-alert--error').innerText()).includes('已被平台停用'));
  await ctx.close();
}

// Mobile admin and role settings
{
  const { ctx, page } = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await loginAs(page, '平台管理员');
  await page.goto(base + '/admin', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  let dims = await page.evaluate(() => ({ iw: innerWidth, sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth }));
  check('mobile admin has no horizontal overflow', dims.sw <= dims.iw + 1, JSON.stringify(dims));
  await page.screenshot({ path: 'docs/screenshots/admin-mobile.png' });
  await page.goto(base + '/account/settings', { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  dims = await page.evaluate(() => ({ iw: innerWidth, sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth }));
  check('mobile role settings has no horizontal overflow', dims.sw <= dims.iw + 1, JSON.stringify(dims));
  await page.screenshot({ path: 'docs/screenshots/account-settings-mobile.png' });
  await ctx.close();
}

console.log(log.join('\n'));
console.log('ERRORS', JSON.stringify(errors, null, 2));
await browser.close();
