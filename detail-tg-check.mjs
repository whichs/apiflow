import { chromium } from 'playwright';
const base=process.env.BASE||'https://apiflow.aogroupai.com';
const tag=process.argv[2]||'before';
const ids=['station-claude-tmdapi','res_zv4y8b6xcmp','api-gpt-openai','station-gemini-g1'];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const out={};
for (const [label,vp] of [['desktop',{width:1440,height:1000}],['mobile',{width:390,height:844}]]) {
  const c=await b.newContext({viewport:vp,permissions:['clipboard-read','clipboard-write']});
  if (process.env.LOGIN) {
    const lp=await c.newPage();
    await lp.goto(base+'/login',{waitUntil:'networkidle'});
    await lp.fill('input[autocomplete="username"]','demo@aiflow.cn');
    await lp.fill('input[autocomplete="current-password"]','demo1234');
    await lp.click('button[type="submit"]');
    await lp.waitForTimeout(2500);
  }
  const p=await c.newPage();
  for (const id of ids) {
    await p.goto(base+'/resources/'+id,{waitUntil:'networkidle'});
    await p.waitForTimeout(1500);
    const btn=p.locator('aside a', {hasText:'Telegram 联系'});
    const n=await btn.count();
    const href=n?await btn.first().getAttribute('href'):null;
    const anyTg=await p.locator('a[href*="t.me/"]').evaluateAll(as=>as.map(a=>[a.innerText.trim().slice(0,30),a.getAttribute('href').slice(0,60)]));
    let copied=null;
    if (label==='desktop') {
      try { await p.locator('aside button',{hasText:'复制资源信息'}).click(); await p.waitForTimeout(400); copied=await p.evaluate(()=>navigator.clipboard.readText()); } catch(e){copied='ERR '+e.message}
    }
    out[label+':'+id]={n,href,decoded:href?decodeURIComponent(new URL(href).searchParams.get('text')||''):null,anyTg,copied};
    if (tag!=='before') {
      const card=p.locator('aside .coop-card').first();
      if (await card.count()) await card.screenshot({path:'/workspace/apiflow-deploy/detail-tg-'+tag+'-'+id+'-'+label+'-card.png'});
      await p.screenshot({path:'/workspace/apiflow-deploy/detail-tg-'+tag+'-'+id+'-'+label+'.png'});
    }
  }
  await c.close();
}
console.log(JSON.stringify(out,null,1));
await b.close();