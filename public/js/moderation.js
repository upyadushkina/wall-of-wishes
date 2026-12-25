import { artwork, copy as c } from './config.js';
import { $, main, api, brand, download, fonts, png, subscribe } from './common.js';
import { render, surface, svg } from './paint.js';
import { scene } from './scene.js';

document.documentElement.lang = 'ru';
document.title = `${c.moderation} · hosq`;
main.innerHTML = `${brand}
  <p id="message" role="status"></p>
  <button id="retry" hidden>${c.retry}</button>
  <section>
    <nav aria-label="${c.team}">
      <a href="/demo/" target="_blank" rel="noopener">${c.teamDemo} ↗</a>
      <a href="/wall/" target="_blank" rel="noopener">${c.teamWall} ↗</a>
      <a href="/moderation/" aria-current="page">${c.moderation}</a>
    </nav>
    <div class="row launch"><span>${c.twoDisplays}:</span>
      <a href="/left/" target="_blank" rel="noopener">${c.split.left} ↗</a>
      <a href="/right/" target="_blank" rel="noopener">${c.split.right} ↗</a>
      <a href="/wall/left/" target="_blank" rel="noopener">${c.split.left} /wall ↗</a>
      <a href="/wall/right/" target="_blank" rel="noopener">${c.split.right} /wall ↗</a>
    </div>
    <div class="row"><h1>${c.moderation}</h1><span id="status"></span><button id="pause"></button></div>
    <div class="row guidance"><p>${c.selectWish}</p>
      <label>${c.zoom} <input type="range" min="1" max="6" step=".5" value="1" id="zoom"></label>
    </div>
    <div id="viewport"><canvas id="moderator" aria-label="${c.selectWish}"></canvas></div>
    <div class="row"><p id="notice" role="status"></p><button id="undoHide" hidden>${c.undoHide}</button></div>
    <div class="row" id="hiddenArt" hidden></div>
    <h2>${c.archive}</h2>
    <div class="row export"><button id="json">${c.json}</button><button id="csv">${c.csv}</button>
      <button id="wall">${c.wallPng}</button><label><input id="clean" type="checkbox"> ${c.clean}</label></div>
    <div class="row search"><input id="search" type="search" placeholder="${c.search}" aria-label="${c.search}">
      <select aria-label="${c.archive}">${['all','visible','hidden','drawings','text'].map(k=>`<option value="${k}">${c[k]}</option>`).join('')}</select>
      <output></output></div>
    <div id="rows"></div><button id="more">${c.more}</button>
  </section>
  <dialog aria-labelledby="confirmTitle">
    <h2 id="confirmTitle">${c.confirm}</h2><div id="selection"></div>
    <strong id="identity"></strong><p>${c.retained}</p>
    <div class="row"><button id="cancel" autofocus>${c.cancel}</button><button id="remove">${c.remove}</button></div>
    <p id="dialogError" role="status"></p>
  </dialog>`;
const message = $('#message'), panel = $('section');
const canvas = $('#moderator'), dialog = $('dialog'), retry = $('#retry');
const view = await scene(canvas,true,null,true);
let artHidden = [], selected, lastRemoved;
let feed, records = new Map(), paused = false, visibleRows = 30;

function explain(error) {
  if (error.message === 'busy') return c.busy;
  if (['schema','apiUnavailable'].includes(error.message)) return c[error.message];
  return c.network;
}
function start() {
  feed?.stop();
  retry.hidden = true;
  message.textContent = c.pending;
  feed = subscribe('moderation',(map,ids,data,initial)=>{
    records = map;
    if (initial || message.textContent === c.network) message.textContent = '';
    if (initial || data.hiddenArt) {
      artHidden = data.hiddenArt || [];
      view.setHiddenArt(artHidden);
      listArt();
    }
    if (initial || data.wishes.length) {
      view.update(records,ids);
      list();
    }
    view.play();
    paused = data.paused;
    $('#pause').textContent = paused ? c.resume : c.pause;
    $('#status').textContent = paused ? c.paused : c.open;
  },e => {
    if (['schema','apiUnavailable'].includes(e.message)) {
      message.textContent = explain(e);
      retry.hidden = false;
    } else message.textContent = c.network;
  });
}
retry.onclick = ()=>start();
async function action(button,task) {
  button.disabled = true;
  try { await task(); }
  catch (e) {
    (dialog.open ? $('#dialogError') : message).textContent = explain(e);
  } finally { button.disabled = false; }
}
$('#pause').onclick = e => action(e.target,async()=>{
  await api('settings',{paused:!paused});
  await feed.poll();
});
function listArt() {
  const container = $('#hiddenArt');
  container.replaceChildren(c.hiddenArt);
  container.hidden = !artHidden.length;
  for (const art of artwork.filter(a=>artHidden.includes(a.key))) {
    const button = document.createElement('button');
    button.dataset.art = art.key;
    button.textContent = `${c.restore} · ${art.name}`;
    button.onclick = ()=>moderate(button,art.key,false);
    container.append(button);
  }
}
function moderate(button,id,hidden) {
  return action(button,async()=>{
    const target = typeof id === 'string' ? {art:id} : {id};
    await api('moderate',{...target,hidden});
    dialog.close();
    lastRemoved = hidden ? id : null;
    $('#notice').textContent = hidden ? c.removed : '';
    $('#undoHide').hidden = !hidden;
    await feed.poll();
  });
}
$('#undoHide').onclick = e=>moderate(e.target,lastRemoved,false);
$('#remove').onclick = e=>moderate(e.target,selected,true);
$('#cancel').onclick = ()=>dialog.close();
$('#zoom').oninput = e=>{
  const viewport = $('#viewport');
  const factor = Number(e.target.value);
  const x = (viewport.scrollLeft+viewport.clientWidth/2)/canvas.clientWidth;
  const y = (viewport.scrollTop+viewport.clientHeight/2)/canvas.clientHeight;
  canvas.style.width = `${factor*100}%`;
  viewport.scrollLeft = x*canvas.clientWidth-viewport.clientWidth/2;
  viewport.scrollTop = y*canvas.clientHeight-viewport.clientHeight/2;
};
let contact;
canvas.onpointerdown = e=>{
  if (e.isPrimary && e.button === 0)
    contact = {id:view.pick(e.clientX,e.clientY,e.pointerType==='touch')};
};
canvas.onpointercancel = ()=>{ contact = null; };
canvas.onclick = e=>{
  const id = contact ? contact.id : view.pick(e.clientX,e.clientY,e.pointerType==='touch');
  contact = null;
  const art = artwork.find(a=>a.key === id && !artHidden.includes(id));
  const row = records.get(id);
  if ((!row || row.is_hidden) && !art) return;
  selected = id;
  const preview = art ? new Image() : render(row,600);
  if (art) { preview.src = art.src; preview.alt = art.name; }
  $('#selection').replaceChildren(preview);
  $('#identity').textContent = art ? art.name : `#${row.id}`;
  $('#dialogError').textContent = '';
  dialog.showModal();
};
function all() { return [...records.values()].sort((a,b)=>b.id-a.id); }
function list() {
  const query = $('#search').value.trim().toLocaleLowerCase();
  const filter = {
    all:()=>true,visible:r=>!r.is_hidden,hidden:r=>r.is_hidden,
    drawings:r=>r.drawing_json.length,text:r=>r.text_content,
  }[$('select').value];
  const matches = all().filter(r=>filter(r) &&
    (!query || r.text_content.toLocaleLowerCase().includes(query) || String(r.id) === query));
  $('output').textContent = `${matches.length} / ${records.size} ${c.adminCount}`;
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
    item.querySelector('time').textContent = new Date(row.created_at).toLocaleString('ru-RU',{timeZone:'Asia/Yerevan'})+' Ереван';
    item.querySelector('p').textContent = row.text_content;
    item.prepend(render(row,320));
    item.querySelector('.toggle').onclick = e => moderate(e.target,row.id,!row.is_hidden);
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
    view.setHiddenArt(artHidden);
    view.update(records);
    view.frame(0,true);
    await png(canvas,'wall-of-wishes');
  } finally { view.dispose(); canvas.width = canvas.height = 1; }
});
await fonts;
start();