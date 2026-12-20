import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,join,sep,extname} from 'node:path';

const root=process.cwd();
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.css':'text/css;charset=utf-8','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end('bad URL');return}
  let target=resolve(root,'.'+pathname);
  if(target!==root&&!target.startsWith(root+sep)){res.writeHead(403).end();return}
  try{
    if((await stat(target)).isDirectory())target=join(target,'index.html');
    const data=await readFile(target);
    res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
  }catch{res.writeHead(404).end('Not Found')}
});
await new Promise(ok=>server.listen(4173,'127.0.0.1',ok));
let browser;
try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  const failures=[];page.on('pageerror',err=>failures.push(err.message));
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
  assert.match(page.url(),/\/v3\//,'root opens clean-slate app');
  await page.locator('#nav button[data-page="tasks"]').click();
  await page.locator('#new-task').click();
  await page.locator('#task-title').fill('Проверить новый штаб');
  await page.locator('#task-form button[type=submit]').click();
  assert.match(await page.locator('#all-tasks').innerText(),/Проверить новый штаб/);
  await page.locator('#nav button[data-page="calendar"]').click();
  await page.locator('[data-calendar-mode="month"]').click();
  assert.match(await page.locator('#calendar-board').innerText(),/Проверить новый штаб/);
  await page.locator('#calendar-add-event').click();
  await page.locator('#event-title').fill('Тестовое событие');
  await page.locator('#event-date').fill(await page.locator('#calendar-date').inputValue());
  await page.locator('#event-form button[type=submit]').click();
  assert.match(await page.locator('#event-list').innerText(),/Тестовое событие/);
  await page.locator('.mobile-more-button').click();
  await page.locator('#nav button[data-page="finance"]').click();
  await page.getByRole('button',{name:'Изменить баланс'}).click();
  await page.locator('#opening-balance').fill('10000');
  await page.locator('#balance-form button[type=submit]').click();
  assert.match(await page.locator('#balance').innerText(),/10\s*000/);
  console.log('DEBUG finance buttons', await page.locator('#page-finance').evaluate(e=>Array.from(e.querySelectorAll('button')).map(b=>({text:b.innerText,display:getComputedStyle(b).display,rect:(()=>{const r=b.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()}))));
  await page.getByRole('button',{name:'+ Операция'}).click();
  await page.locator('#tx-amount').fill('500');
  await page.locator('#transaction-form button[type=submit]').click();
  assert.match(await page.locator('#balance').innerText(),/9\s*500/);
  await page.getByRole('button',{name:'+ Лимит'}).click();
  await page.locator('#budget-category').selectOption({label:'Продукты'});
  await page.locator('#budget-amount').fill('2000');
  await page.locator('#budget-form button[type=submit]').click();
  assert.match(await page.locator('#budget-breakdown').innerText(),/2\s*000/);
  await page.reload({waitUntil:'networkidle'});
  await page.locator('#nav button[data-page="finance"]').click();
  assert.match(await page.locator('#balance').innerText(),/9\s*500/,'local persistence after reload');
  await page.locator('.mobile-more-button').click();
  await page.locator('#nav button[data-page="settings"]').click();
  assert.match(await page.locator('#cloud-status').innerText(),/отдельный.*Supabase|настроен/i);
  assert.match(await page.locator('#telegram-status').innerText(),/Supabase|аккаунт|подключ/i);
  assert.deepEqual(failures,[],'no runtime errors in browser');
  // Mobile smoke: menu is horizontally scrollable and content remains usable.
  await page.setViewportSize({width:390,height:844});
  await page.locator('#nav button[data-page="tasks"]').click();
  assert.match(await page.locator('#all-tasks').innerText(),/Проверить новый штаб/);
  console.log('Shtab 3.0 browser smoke: navigation, tasks, calendar events, finance, persistence, settings, mobile OK');
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
