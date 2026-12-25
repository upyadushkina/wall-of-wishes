import {editor as cfg, theme, copy as c} from './config.js';
import {main, $, brand, fonts, api} from './common.js';
import {W,H,paint,render} from './paint.js';

const key = 'tanits-wish-draft-v1';
const fresh = () => ({submission_id:crypto.randomUUID(),drawing_json:[],text_content:'',text_color:theme.palette[0]});
let draft = fresh(), reset, redo = [], color = theme.palette[0], width = cfg.weights[1];
let active, erase = false, busy = false, hasInk = false, pointCount = 0;
try { draft = JSON.parse(sessionStorage.getItem(key)) || draft; } catch {}
const palette = name => `<div class="palette" id="${name}" role="group" aria-label="${c[name]}">${theme.palette.map(hex =>
  `<button type="button" style="--swatch:${hex}" data-color="${hex}" aria-label="${c[name]} ${hex}"></button>`).join('')}</div>`;
main.innerHTML = `${brand}
  <section id="studio">
    <div class="intro"><h1>${c.call}</h1><p>${c.hint}</p><img src="/assets/decorations/06-eight-point-star.png" alt=""></div>
    <div class="workspace">
      <div class="sheet">
        <div class="toolbar">
          <strong>${c.draw}</strong>
          <div id="brushes">${cfg.weights.map(w=>`<button data-width="${w}" aria-label="${c.width} ${w}"><i style="width:${w}px"></i></button>`).join('')}</div>
          <button id="erase">${c.erase}</button>
        </div>
        ${palette('color')}
        <canvas id="paper" width="${W}" height="${H}" aria-label="${c.draw}"></canvas>
        <div class="toolbar edits"><button id="undo">↶ ${c.undo}</button><button id="redo">↷ ${c.redo}</button><button id="clear">${c.clear}</button></div>
        <div class="toolbar"><label for="words">${c.write}</label><output></output></div>
        <textarea id="words" rows="2" placeholder="${c.placeholder}" dir="auto"></textarea>
        ${palette('textColor')}
      </div>
      <aside>
        <strong>${c.preview}</strong>
        <div class="proof"><canvas id="proof"></canvas><img src="/assets/decorations/02-rainbow.png" alt=""></div>
        <p>${c.notice}</p>
        <button id="send" class="primary">${c.send} ↗</button>
        <div role="status" id="feedback"></div>
      </aside>
    </div>
  </section>
  <section id="success" hidden>
    <img src="/assets/decorations/02-rainbow.png" alt=""><h1>${c.success}</h1><p>${c.look}</p>
    <button class="primary">${c.again}</button>
  </section>`;
const paper = $('#paper'), ctx = paper.getContext('2d',{willReadFrequently:true});
const words = $('#words'), send = $('#send'), feedback = $('#feedback');
words.value = draft.text_content;
function draw() {
  ctx.clearRect(0,0,W,H);
  paint(ctx,draft.drawing_json);
}
function selected() {
  for (const b of document.querySelectorAll('[data-width],[data-color],#erase')) {
    const yes = b.id === 'erase' ? erase : b.dataset.width ? !erase && Number(b.dataset.width) === width :
      b.parentElement.id === 'color' ? !erase && b.dataset.color === color : b.dataset.color === draft.text_color;
    b.setAttribute('aria-pressed',String(yes));
  }
}
function payload() {
  return {...draft, text_content:draft.text_content.trim(),drawing_json:hasInk ? draft.drawing_json : []};
}
function refresh(changed = false) {
  if (changed) { draft.submission_id = crypto.randomUUID(); feedback.textContent = ''; }
  draw();
  pointCount = draft.drawing_json.reduce((n,s)=>n+s.points.length,0);
  hasInk = pointCount > 0 && new Uint32Array(ctx.getImageData(0,0,W,H).data.buffer).some(pixel=>pixel);
  const empty = !hasInk && !/[^\s\p{Cf}]/u.test(draft.text_content);
  $('#undo').disabled = !draft.drawing_json.length;
  $('#clear').disabled = !draft.drawing_json.length;
  $('#redo').disabled = !redo.length;
  $('output').textContent = `${[...draft.text_content].length} / ${cfg.limit}`;
  $('#proof').hidden = empty;
  $('.proof img').hidden = !empty;
  if (!empty) render(payload(),W,1,$('#proof'));
  send.disabled = busy || empty;
  selected();
  try { sessionStorage.setItem(key,JSON.stringify(draft)); } catch {}
}
function addPoint(event) {
  if (pointCount >= cfg.maxPoints) return;
  const r = paper.getBoundingClientRect();
  const norm = n => Math.max(0,Math.min(1,Math.round(n*10000)/10000));
  const x = norm((event.clientX-r.left)/r.width), y = norm((event.clientY-r.top)/r.height);
  const points = draft.drawing_json.at(-1).points, last = points.at(-1);
  if (last && Math.hypot((last[0]-x)*W,(last[1]-y)*H)<1.7) return;
  points.push([x,y]);
  pointCount++;
}
paper.onpointerdown = e => {
  if (active != null || busy || e.button !== 0) return;
  if (draft.drawing_json.length >= cfg.maxStrokes || pointCount >= cfg.maxPoints) {
    feedback.textContent = c.limit;
    return;
  }
  active = e.pointerId;
  paper.setPointerCapture(active);
  send.disabled = true;
  redo = [];
  draft.drawing_json.push({tool:erase?'eraser':'pen',color,width:erase?cfg.eraser:width,points:[]});
  addPoint(e);
  draw();
};
paper.onpointermove = e => {
  if (active !== e.pointerId) return;
  for (const point of e.getCoalescedEvents?.() || []) addPoint(point);
  addPoint(e);
  draw();
};
paper.onpointerup = paper.onlostpointercapture = paper.onpointercancel = e => {
  if (active !== e.pointerId) return;
  if (e.type === 'pointerup') addPoint(e);
  active = null;
  refresh(true);
  if (pointCount >= cfg.maxPoints) feedback.textContent = c.limit;
};
$('.sheet').onclick = e => {
  const b = e.target.closest('button');
  if (!b || busy || active != null) return;
  if (b.dataset.width) { width = Number(b.dataset.width); erase = false; }
  if (b.id === 'erase') erase = !erase;
  if (b.dataset.color && b.parentElement.id === 'color') { color = b.dataset.color; erase = false; }
  if (b.parentElement.id === 'textColor') draft.text_color = b.dataset.color;
  if (b.id === 'undo') redo.push(draft.drawing_json.pop());
  if (b.id === 'redo') draft.drawing_json.push(redo.pop());
  if (b.id === 'clear') { redo = [...draft.drawing_json].reverse(); draft.drawing_json = []; }
  refresh(['undo','redo','clear'].includes(b.id) || b.parentElement.id === 'textColor');
};
words.oninput = e => {
  if (e.isComposing) return;
  const value = [...words.value].slice(0,cfg.limit).join('');
  if (words.value !== value) words.value = value;
  draft.text_content = value;
  refresh(true);
};
function again() {
  clearTimeout(reset);
  draft = fresh(); words.value = ''; redo = []; erase = false;
  color = theme.palette[0]; width = cfg.weights[1];
  $('#studio').hidden = false;
  $('#success').hidden = true;
  feedback.textContent = '';
  refresh();
  window.scrollTo(0,0);
}
function idle() {
  if ($('#success').hidden || !cfg.resetMs) return;
  clearTimeout(reset);
  reset = setTimeout(again,cfg.resetMs);
}
for (const event of ['pointerdown','pointermove','keydown']) window.addEventListener(event,idle);
$('#success button').onclick = again;
send.onclick = async () => {
  if (busy || send.disabled || active != null) return;
  busy = true;
  $('.sheet').inert = true;
  send.disabled = true;
  send.textContent = c.sending;
  feedback.textContent = '';
  try {
    const result = await api('wishes',payload());
    if (!result.id) throw new Error('failed');
    try { sessionStorage.removeItem(key); } catch {}
    $('#studio').hidden = true;
    $('#success').hidden = false;
    window.scrollTo(0,0);
    idle();
  } catch (e) {
    feedback.textContent = ['busy','closed','invalid','empty'].includes(e.message) ? c[e.message] : c.failed;
  } finally {
    busy = false;
    $('.sheet').inert = false;
    send.disabled = false;
    send.textContent = `${c.send} ↗`;
  }
};
refresh();
fonts.then(()=> { if ($('#success').hidden) refresh(); });
