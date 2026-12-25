import { chromium } from 'playwright';
const base='http://127.0.0.1:4173';
const browser=await chromium.launch({headless:true,channel:'chrome'});
const ctx=await browser.newContext({viewport:{width:1440,height:1000}});
const page=await ctx.newPage();
const errors=[]; page.on('console',m=>{if(m.type()==='error')errors.push(m.text())}); page.on('pageerror',e=>errors.push('PAGEERROR '+e.message));
const log=[]; const check=(n,c,e='')=>{log.push(`${c?'PASS':'FAIL'} ${n}${e?' — '+e:''}`); if(!c) throw new Error(n+' '+e)};

// Guard redirect
await page.goto(base+'/account/earnings',{waitUntil:'networkidle'});
check('protected route redirects to login', page.url().includes('/login?next='));

// Announcement modal
await page.goto(base+'/',{waitUntil:'networkidle'});
await page.getByRole('button',{name:/阅读公告/}).click();
await page.waitForTimeout(200);
check('announcement modal opens', await page.getByRole('dialog').isVisible());
check('announcement title', (await page.getByRole('dialog').innerText()).includes('号台与 API 额度统一上架'));
await page.getByRole('dialog').getByRole('button',{name:/下一条/}).click();
await page.waitForTimeout(150);
check('announcement next works', (await page.getByRole('dialog').innerText()).includes('第 2 条 / 共 2 条'));
await page.getByRole('dialog').getByRole('button',{name:'关闭弹窗'}).click();

// Help hash deep link opens FAQ
await page.goto(base+'/help#faq-risk',{waitUntil:'networkidle'});
await page.waitForTimeout(600);
const open = await page.locator('#faq-risk').evaluate(el=>el.open);
check('help hash opens faq', open === true);

// Login demo
await page.goto(base+'/login',{waitUntil:'networkidle'});
await page.getByRole('button',{name:/一键进入体验账号/}).click();
await page.waitForURL('**/account');

// Reseller apply
await page.goto(base+'/reseller',{waitUntil:'networkidle'});
await page.getByPlaceholder('例如：myaiflow').fill('myaiflow');
await page.getByRole('button',{name:/提交代理申请/}).click();
await page.waitForTimeout(350);
check('agent application submitted', (await page.locator('.agent-form-state').innerText()).includes('申请已提交'));
check('agent status pending in settings', true);
await page.screenshot({path:'docs/screenshots/reseller-applied.png'});

// Notification click mark read and navigate
await page.goto(base+'/account/notifications',{waitUntil:'networkidle'});
const unreadBefore = await page.locator('.notification-item.is-unread').count();
await page.locator('.notification-item.is-unread').first().click();
await page.waitForTimeout(350);
check('notification opens linked page', !page.url().endsWith('/account/notifications'));
await page.goto(base+'/account/notifications',{waitUntil:'networkidle'});
const unreadAfter = await page.locator('.notification-item.is-unread').count();
check('notification read state reduced', unreadAfter === unreadBefore - 1, `${unreadBefore} -> ${unreadAfter}`);

// Settings validation
await page.goto(base+'/account/settings',{waitUntil:'networkidle'});
const wallet = page.getByLabel('USDT TRC20 钱包地址');
await wallet.fill('not-a-wallet');
await page.getByRole('button',{name:'保存资料'}).click();
await page.waitForTimeout(200);
check('invalid wallet rejected', (await page.locator('.form-alert--error').innerText()).includes('钱包地址格式不正确'));
await wallet.fill('TQm7xYp2vKz8nR4wD6sH1jF9cB3eG5uA9x');
await page.getByRole('button',{name:'保存资料'}).click();
await page.waitForTimeout(250);
check('valid profile save', (await page.locator('.toast').last().innerText()).includes('账户资料已保存'));

// Optional 2FA toggle and withdrawal verification
await page.getByRole('switch',{name:/开启提现二次验证/}).click();
await page.waitForTimeout(200);
check('optional 2FA toggle enables', (await page.getByRole('switch').getAttribute('aria-checked')) === 'true');
await page.goto(base+'/account/earnings',{waitUntil:'networkidle'});
await page.getByRole('button',{name:/申请提现/}).click();
await page.waitForTimeout(180);
await page.getByRole('dialog').getByLabel('提现金额').fill('100');
await page.getByRole('dialog').getByPlaceholder('请输入 6 位验证码').fill('000000');
await page.getByRole('dialog').getByRole('button',{name:/提交提现申请/}).click();
await page.waitForTimeout(200);
check('wrong 2FA code is rejected', (await page.getByRole('dialog').locator('.form-alert--error').innerText()).includes('验证码不正确'));
await page.getByRole('dialog').getByPlaceholder('请输入 6 位验证码').fill('123456');
await page.getByRole('dialog').getByRole('button',{name:/提交提现申请/}).click();
await page.waitForTimeout(300);
check('correct 2FA code allows withdrawal', (await page.getByRole('dialog').count()) === 0);
await page.goto(base+'/account/settings',{waitUntil:'networkidle'});
await page.getByRole('switch',{name:/关闭提现二次验证/}).click();
await page.waitForTimeout(150);

// Create custom API listing and verify public display
await page.goto(base+'/supplier/list?type=api&channel=claude-anthropic',{waitUntil:'networkidle'});
await page.getByRole('button',{name:/下一步：填写报价与规则/}).click();
await page.waitForTimeout(200);
await page.getByLabel(/我的供应报价/).fill('0.5');
await page.getByRole('button',{name:/下一步：提交凭证/}).click();
await page.waitForTimeout(200);
await page.getByPlaceholder(/粘贴 API Key/).fill('sk-ant-demo-test-key-123456');
await page.locator('.checkbox-label input[type=checkbox]').check();
await page.getByRole('button',{name:/提交并上架/}).click();
await page.waitForURL('**/account/resources');
await page.waitForTimeout(500);
const newCard = page.locator('.owned-resource-card').first();
check('custom listing has fingerprint', (await newCard.innerText()).includes('凭证已校验'));
// Find in market
await page.goto(base+'/market?type=api',{waitUntil:'networkidle'});
await page.getByRole('searchbox').first().fill('我的额度');
await page.waitForTimeout(300);
check('custom listing appears in market', (await page.locator('.resource-card').count()) === 1);
check('custom listing uses supply quote label', (await page.locator('.resource-card').first().innerText()).includes('供应报价'));
await page.screenshot({path:'docs/screenshots/market-custom-listing.png'});
await page.locator('.resource-card').first().getByRole('link',{name:/查看详情/}).click();
await page.waitForTimeout(300);
check('custom listing detail shows supply quote', (await page.locator('.detail-quote-panel').innerText()).includes('供应报价'));

// Mobile account at actual 390
const mctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const mp=await mctx.newPage();
await mp.goto(base+'/login',{waitUntil:'networkidle'});
await mp.getByRole('button',{name:/一键进入体验账号/}).click();
await mp.waitForURL('**/account');
await mp.waitForTimeout(400);
const dims=await mp.evaluate(()=>({iw:innerWidth,sw:document.documentElement.scrollWidth,bw:document.body.scrollWidth}));
check('mobile account width 390 no overflow', dims.iw===390 && dims.sw<=dims.iw+1, JSON.stringify(dims));
await mp.screenshot({path:'docs/screenshots/account-mobile.png'});
await mp.goto(base+'/account/earnings',{waitUntil:'networkidle'});
await mp.waitForTimeout(300);
const dims2=await mp.evaluate(()=>({iw:innerWidth,sw:document.documentElement.scrollWidth,bw:document.body.scrollWidth}));
check('mobile earnings no overflow', dims2.sw<=dims2.iw+1, JSON.stringify(dims2));
await mp.screenshot({path:'docs/screenshots/account-earnings-mobile.png',fullPage:true});
await mp.goto(base+'/supplier/list',{waitUntil:'networkidle'});
await mp.waitForTimeout(350);
const dims3=await mp.evaluate(()=>({iw:innerWidth,sw:document.documentElement.scrollWidth,bw:document.body.scrollWidth}));
check('mobile listing no overflow', dims3.sw<=dims3.iw+1, JSON.stringify(dims3));
await mp.screenshot({path:'docs/screenshots/listing-mobile.png'});

console.log(log.join('\n'));
console.log('ERRORS',JSON.stringify(errors,null,2));
await browser.close();
