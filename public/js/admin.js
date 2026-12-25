import { copy as c } from './config.js';
import { $, main, api, brand, download, fonts, png, subscribe } from './common.js';
import { render, surface, svg } from './paint.js';
import { scene } from './scene.js';

main.innerHTML = `${brand}<form hidden><h1>${c.admin}</h1>
  <label for="password">${c.password}</label><input type="password" id="password" autocomplete="current-password" required>
  <button class="primary">${c.login}</button></form>
  <p id="message" role="status">${c.pending}</p>
  <section hidden>
    <div class="row"><h1>${c.admin}</h1><span id="status"></span><button id="pause"></button><button id="logout">${c.logout}</button></div>
    <div class="row export"><button id="json">${c.json}</button><button id="csv">${c.csv}</button>
      <button id="wall">${c.wallPng}</button><label><input id="clean" type="checkbox"> ${c.clean}</label></div>
    <div class="row search"><input id="search" type="search" placeholder="${c.search}" aria-label="${c.search}">
      <select aria-label="${c.count}">${['all','visible','hidden','drawings','text'].map(k=>`<option value="${k}">${c[k]}</option>`).join('')}</select>
      <output></output></div>
    <div id="rows"></div><button id="more">${c.more}</button>
  </section>`;
const message = $('#message'), form = $('form'), panel = $('section');
let feed, records = new Map(), paused = false, visibleRows = 30;
function login(note='') {
  feed?.stop();
  panel.hidden = true;
  form.hidden = false;
  form.reset();
  message.textContent = note;
  records.clear();
  $('#rows').replaceChildren();
  $('#search').value = '';
  $('select').value = 'all';
}
function start() {
  form.hidden = true;
  message.textContent = c.pending;
  feed = subscribe('admin',(map,ids,data,initial)=>{
    records = map;
    if (message.textContent === c.pending || message.textContent === c.reconnect) message.textContent = '';
    panel.hidden = false;
    paused = data.paused;
    $('#pause').textContent = paused ? c.resume : c.pause;
    $('#status').textContent = paused ? c.paused : c.open;
    if (initial || data.wishes.length) list();
  },e => {
    if (e.status === 401) login();
    else message.textContent = c.reconnect;
  });
}
async function action(button,task) {
  button.disabled = true;
  message.textContent = '';
  try { await task(); }
  catch (e) {
    if (e.status === 401) login(c.expired);
    else message.textContent = button.form ? c.denied : c.error;
  } finally { button.disabled = false; }
}
form.onsubmit = e => {
  e.preventDefault();
  action($('form button'),async()=>{
    await api('login',{password:$('#password').value});
    form.reset();
    start();
  });
};
$('#logout').onclick = e => action(e.target,async()=>{
  await api('logout',{});
  login();
});
$('#pause').onclick = e => action(e.target,async()=>{
  await api('settings',{paused:!paused});
  await feed.poll();
});
function all() { return [...records.values()].sort((a,b)=>b.id-a.id); }
function list() {
  const query = $('#search').value.trim().toLocaleLowerCase();
  const filter = {
    all:()=>true,visible:r=>!r.is_hidden,hidden:r=>r.is_hidden,
    drawings:r=>r.drawing_json.length,text:r=>r.text_content,
  }[$('select').value];
  const matches = all().filter(r=>filter(r) &&
    (!query || r.text_content.toLocaleLowerCase().includes(query) || String(r.id) === query));
  $('output').textContent = `${matches.length} / ${records.size} ${c.count}`;
  const rows = $('#rows');
  rows.replaceChildren();
  if (!matches.length) rows.textContent = c.none;
  $('#more').hidden = matches.length <= visibleRows;
  for (const row of matches.slice(0,visibleRows)) {
    const item = document.createElement('article');
    item.dataset.id = row.id;
    item.innerHTML = `<div><b>#${row.id} · ${row.is_hidden ? c.hidden : c.visible}</b>
      <time></time><p dir="auto"></p></div><div class="row"><button class="toggle">${row.is_hidden?c.restore:c.hide}</button>
      <button class="svg">${c.svg}</button><button class="png">${c.png}</button></div>`;
    item.querySelector('time').textContent = new Date(row.created_at).toLocaleString('en-GB',{timeZone:'Asia/Yerevan'})+' Yerevan';
    item.querySelector('p').textContent = row.text_content;
    item.prepend(render(row,320));
    item.querySelector('.toggle').onclick = e => action(e.target,async()=>{
      await api('moderate',{id:row.id,hidden:!row.is_hidden});
      await feed.poll();
    });
    item.querySelector('.svg').onclick = () => download(svg(row),`wish-${row.id}.svg`);
    item.querySelector('.png').onclick = e => action(e.target,()=>png(render(row,1440),`wish-${row.id}`));
    rows.append(item);
  }
}
$('#search').oninput = $('select').onchange = ()=> { visibleRows = 30; list(); };
$('#more').onclick = ()=> { visibleRows += 30; list(); };
$('#json').onclick = ()=>download(new Blob([JSON.stringify(all())],{type:'application/json'}),'wishes.json');
function cell(value) {
  let s = String(value);
  if (/^[\s\uFEFF]*[=+\-@]/.test(s)) s = "'"+s;
  return `"${s.replaceAll('"','""')}"`;
}
$('#csv').onclick = ()=>{
  const fields = ['id','text_content','text_color','created_at','updated_at','is_hidden'];
  const data = [fields.join(','),...all().map(r=>fields.map(key=>cell(r[key])).join(','))];
  download(new Blob(['\uFEFF',data.join('\r\n')],{type:'text/csv;charset=utf-8'}),'wishes.csv');
};
$('#wall').onclick = e => action(e.target,async()=>{
  const canvas = surface(1,1);
  const view = await scene(canvas,!$('#clean').checked);
  try {
    view.update(records);
    view.frame(0,true);
    await png(canvas,'wall-of-wishes');
  } finally { view.dispose(); canvas.width = canvas.height = 1; }
});
await fonts;
start();
