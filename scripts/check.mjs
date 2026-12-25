import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {placement} from '../public/js/layout.js';
import {wall} from '../public/js/config.js';
for (const path of ['index.html','wall/index.html','wish/index.html','admin/index.html','demo/index.html',
  ...wall.decorations.map(d=>'assets/decorations/'+d.file)]) {
  assert(existsSync('public/'+path),path);
}
assert.deepEqual(JSON.parse(readFileSync('public/_routes.json')).include,['/api/*']);
for (const file of readdirSync('public',{recursive:true})) {
  assert(!/^\.dev\.vars|\.sql$|\.sqlite|\.env$/.test(file),file);
  if (file.endsWith('.js')) execFileSync(process.execPath,['--check','public/'+file]);
}
const layout = placement(), early = layout(50).map(({x,y})=>[x,y]);
const full = layout(1000);
assert.deepEqual(full.slice(0,50).map(({x,y})=>[x,y]),early);
assert(full.every(p=>p.space>0 && p.x>0 && p.x<wall.width && p.y>0 && p.y<wall.height));
console.log('Routes, scripts, decorations and stable 1,000-wish placement OK');
