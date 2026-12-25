// Runs against a disposable copy and a real Wrangler D1, never a remote or personal DB.
import { chromium, webkit } from 'playwright';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { theme, editor } from '../public/js/config.js';
import { copy as c } from '../public/js/config.js';

mkdirSync('.wrangler',{recursive:true});
const cwd = mkdtempSync(resolve('.wrangler/rehearsal-'));
const cli = resolve('node_modules/.bin/wrangler');
const password = randomBytes(20).toString('hex');
const env = {...process.env, PWD:cwd, WRANGLER_SEND_METRICS:'false'};
const origin = 'http://127.0.0.1:8917';
const errors = [];
let server,browser,safari;
function watch(page) {
  page.setDefaultTimeout(16000);
  page.on('pageerror',e=>{ errors.push(String(e)); console.error(String(e)); });
  return page;
}
async function start() {
  if (await fetch(origin+'/api/wishes').then(()=>true).catch(()=>false)) throw new Error('Test port 8917 already in use.');
  server = spawn(cli,['pages','dev','--port','8917','--ip','127.0.0.1','--log-level','warn',
    '--persist-to',cwd+'/state'],
    {cwd,env,stdio:['ignore','inherit','inherit']});
  for (let i=0;i<90;i++) {
    assert.equal(server.exitCode,null,'Wrangler stopped early');
    if (await fetch(origin+'/api/wishes').then(r=>r.ok).catch(()=>false)) return;
    await wait(250);
  }
  throw new Error('Pages did not start');
}
async function stop() {
  if (server && server.exitCode == null && !server.signalCode) {
    const exit = once(server,'exit');
    server.kill('SIGTERM');
    await exit;
  }
}
const post = (path,body) => fetch(origin+'/api/'+path,{method:'POST',
  headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
const wish = text => ({submission_id:randomUUID(),text_content:text,text_color:theme.palette[0],drawing_json:[]});
async function feed() {
  const rows = [];
  let cursor = 0,more = true;
  while (more) {
    const data = await (await fetch(origin+'/api/wishes?since='+cursor)).json();
    rows.push(...data.wishes);
    ({more,cursor} = data);
  }
  return rows;
}
async function save(page,selector) {
  const result = page.waitForEvent('download');
  await page.locator(selector).first().click();
  return readFileSync(await (await result).path());
}
async function stroke(page) {
  const {x,y,width,height} = await page.locator('#paper').boundingBox();
  await page.mouse.move(x+.25*width,y+.28*height);
  await page.mouse.down();
  await page.mouse.move(x+.7*width,y+.8*height,{steps:20});
  await page.mouse.up();
}
try {
  for (const name of ['public','functions','migrations','wrangler.jsonc','package.json'])
    cpSync(name,`${cwd}/${name}`,{recursive:true});
  writeFileSync(cwd+'/.dev.vars',`ADMIN_PASSWORD=${password}\nSESSION_SECRET=${randomBytes(36).toString('hex')}\n`,{mode:0o600});
  execFileSync(cli,['d1','migrations','apply','DB','--local','--persist-to',cwd+'/state'],{cwd,env,stdio:'pipe'});
  await start();
  const session = await post('login',{password});
  assert.equal(session.status,200,JSON.stringify(await session.json()));
  assert.equal((await fetch(origin+'/api/admin')).status,401);
  assert.equal((await post('wishes',wish(''))).status,400);
  assert.equal((await post('wishes',wish('a'.repeat(editor.limit+1)))).status,400);
  assert.equal((await post('wishes',wish('a'.repeat(editor.maxBytes)))).status,413);
  assert.equal((await post('wishes',{...wish('x'),drawing_json:[{points:[[2,0]]}]})).status,400);
  assert.equal((await post('moderate',{id:1,hidden:true})).status,401);
  assert.equal((await fetch(origin+'/api/settings',{method:'POST',body:'{}'})).status,403);
  console.log('Local DB migrated; invalid, unauthenticated and non-origin requests rejected.');

  browser = await chromium.launch();
  const wall = watch(await browser.newPage({viewport:{width:2240,height:880}}));
  const admin = watch(await browser.newPage());
  const visitor = watch(await browser.newPage({viewport:{width:390,height:844}}));
  await Promise.all([wall.goto(origin+'/wall'),admin.goto(origin+'/admin'),visitor.goto(origin+'/wish')]);
  await wall.waitForSelector('canvas[data-count="0"]');
  await admin.fill('#password',password);
  await admin.click('form button');
  await admin.waitForSelector('#pause');
  const auth = (await admin.context().cookies()).find(k=>k.name==='__Host-wishes');
  assert(auth?.secure && auth.httpOnly && auth.sameSite==='Strict');
  assert(await visitor.isDisabled('#send'));
  await stroke(visitor);
  await visitor.click('#undo');
  assert(await visitor.isDisabled('#send'));
  await visitor.click('#redo');
  assert(await visitor.isEnabled('#send'));
  await visitor.click('#erase');
  await stroke(visitor);
  assert(await visitor.isDisabled('#send'));
  await visitor.click('#undo');
  await visitor.fill('#words','Սեր • Мир • Peace');
  // Drop the acknowledgement *after* D1 accepted a real request.
  await visitor.route('**/api/wishes',async route=>{
    const response = await route.fetch();
    if (!response.ok()) errors.push(`POST ${response.status()}`);
    await route.abort('failed');
  },{times:1});
  await visitor.click('#send');
  await visitor.waitForSelector('#feedback:not(:empty)');
  assert.equal((await feed()).length,1);
  await visitor.reload();
  assert.equal(await visitor.inputValue('#words'),'Սեր • Мир • Peace');
  await visitor.click('#send');
  await visitor.waitForSelector('#success');
  assert.equal((await feed()).length,1);
  assert.equal((await post('wishes',wish('    '))).status,400);
  await wall.waitForSelector('canvas[data-count="1"]');
  await admin.waitForSelector('article');
  console.log('Mobile drawing, eraser, undo/redo, multilingual text, failed response, reload and exactly-once retry OK.');

  await admin.click('.toggle');
  await wall.waitForSelector('canvas[data-count="0"]');
  const [hidden] = await feed();
  assert.deepEqual(Object.keys(hidden).sort(),['id','is_hidden','revision']);
  await admin.getByText(c.restore,{exact:true}).click();
  await wall.waitForSelector('canvas[data-count="1"]');
  await admin.click('#pause');
  await admin.getByText(c.resume,{exact:true}).waitFor();
  assert.equal((await post('wishes',wish('paused'))).status,423);
  assert.equal((await (await fetch(origin+'/api/wishes?since=3')).json()).paused,true);
  await admin.click('#pause');
  await admin.getByText(c.pause,{exact:true}).waitFor();
  const svg = await save(admin,'.svg');
  assert(svg.includes('<path') && svg.includes('Սեր'));
  const art = PNG.sync.read(await save(admin,'.png'));
  assert.equal(art.width,1440);
  assert.equal(art.data[3],0);
  console.log('Session flags, moderation, hidden tombstone, pause/resume, SVG and transparent PNG OK.');

  await wall.context().setOffline(true);
  const burst = await Promise.all(Array.from({length:40},(_,i)=>post('wishes',wish(`Burst ${i}`))));
  assert(burst.every(r=>r.ok),JSON.stringify(burst.map(r=>r.status)));
  await wait(2200);
  await wall.context().setOffline(false);
  await wall.waitForSelector('canvas[data-count="41"]');
  const rows = await feed();
  assert.equal(new Set(rows.map(r=>r.id)).size,41);
  await admin.waitForFunction(()=>document.querySelector('output').textContent.startsWith('41 / 41'));
  await admin.fill('#search','Սեր');
  assert.equal(await admin.locator('article').count(),1);
  assert.equal(JSON.parse(await save(admin,'#json')).length,41);
  assert((await save(admin,'#csv')).includes('Սեր'));
  const panorama = PNG.sync.read(await save(admin,'#wall'));
  assert.deepEqual([panorama.width,panorama.height],[4480,1760]);
  function decode(source) {
    const crop = new PNG({width:400,height:400});
    PNG.bitblt(source,crop,4080,1360,400,400,0,0);
    return jsQR(new Uint8ClampedArray(crop.data),400,400)?.data;
  }
  assert.equal(decode(panorama),origin+'/wish');
  await admin.check('#clean');
  assert.equal(decode(PNG.sync.read(await save(admin,'#wall'))),undefined);
  await admin.click('#logout');
  await admin.waitForSelector('#password');
  assert.equal((await admin.request.get(origin+'/api/admin')).status(),401);
  console.log('40 simultaneous writes, multi-page reconnect, search, JSON, CSV, full PNG with decoded QR and clean PNG OK.');

  await stop();
  await start();
  assert.deepEqual(await feed(),rows);
  await wall.reload();
  await wall.waitForSelector('canvas[data-count="41"]');
  await wall.close();
  console.log('Wrangler restart and fresh wall load preserved rows, including seeds and revisions.');
  safari = await webkit.launch();
  const mobile = watch(await safari.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true}));
  await mobile.goto(origin+'/wish');
  await mobile.locator('#paper').tap();
  await mobile.tap('#send');
  await mobile.waitForSelector('#success');
  await mobile.tap('#success button');
  await mobile.fill('#words','Բարի տարի');
  await mobile.tap('#send');
  await mobile.waitForSelector('#success');
  assert.equal((await feed()).length,43);
  await mobile.waitForSelector('#studio',{timeout:editor.resetMs+4000});
  assert.equal(await mobile.inputValue('#words'),'');
  console.log('WebKit touch drawing-only, manual reset, Armenian text-only and automatic inactivity reset OK.');

  const demo = watch(await browser.newPage({viewport:{width:4480,height:1760}}));
  demo.on('request',r=>{if (r.url().includes('/api/')) errors.push('Demo called an API');});
  await demo.goto(origin+'/demo');
  await demo.getByText(c.offline,{exact:true}).waitFor();
  await demo.context().setOffline(true);
  await demo.reload();
  for (const n of [10,50,100,300,500,1000]) {
    await demo.click(`[data-size="${n}"]`);
    await demo.waitForSelector(`canvas[data-count="${n}"]`);
  }
  assert.deepEqual(await demo.locator('canvas').evaluate(el=>[el.width,el.height,el.clientWidth,el.clientHeight]),[4480,1760,4480,1760]);
  const fps = await demo.evaluate(()=>new Promise(resolve=>{
    let frames=0;
    const start=performance.now();
    function tick(now) {
      frames++;
      if (now-start>=2500) resolve(Math.round(1000*frames/(now-start)));
      else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }));
  await demo.click('[data-add="12"]');
  await demo.waitForSelector('canvas[data-count="1012"]');
  assert.equal((await feed()).length,43);
  assert.deepEqual(errors,[]);
  console.log(`Offline demo reload, all six sizes, 1,000 at native resolution (~${fps} rAF/s, headless only), +12 burst, no API or page errors.`);
} finally {
  await browser?.close();
  await safari?.close();
  await stop();
  rmSync(cwd,{recursive:true,force:true});
}
