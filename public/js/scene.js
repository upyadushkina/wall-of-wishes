import qrCode from './qr.js';
import {theme,wall as cfg,copy as c} from './config.js';
import {render,surface} from './paint.js';
import {placement,qx,qy} from './layout.js';
import {fonts} from './common.js';

const {width:W,height:H,qr} = cfg;
const clamp = n => Math.min(1,Math.max(0,n));
const smooth = t => (t=clamp(t),t*t*(3-2*t));
const lerp = (a,b,t) => a+(b-a)*t;
async function image(src) {
  if (!src) return null;
  const img = new Image();
  img.src = src;
  try { await img.decode(); return img; } catch { return null; }
}
function buildQR() {
  const {modules} = qrCode.create(qr.destination || new URL('/wish',location.origin).href,{errorCorrectionLevel:'M'});
  const n = modules.size + 8;
  const size = Math.floor(qr.size/n);
  const canvas = surface(n*size,n*size), ctx = canvas.getContext('2d');
  ctx.fillStyle = theme.palette[0];
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle = theme.ink;
  for (let r=0;r<modules.size;r++) for (let col=0;col<modules.size;col++)
    if (modules.get(r,col)) ctx.fillRect((col+4)*size,(r+4)*size,size,size);
  return canvas;
}
function labels(logo) {
  const brand = surface(870,260), ctx = brand.getContext('2d');
  if (logo) ctx.drawImage(logo,72,76,172,172*logo.height/logo.width);
  const left = logo ? 283 : 72;
  ctx.font = `800 38px ${theme.display}`;
  ctx.fillStyle = theme.palette[3];
  ctx.fillText(c.event,left,116,540);
  ctx.fillStyle = theme.palette[0];
  ctx.font = `800 55px ${theme.display}`;
  ctx.fillText(c.title,left,186,540);
  const code = buildQR();
  const block = surface(qr.size,qr.size+62), b = block.getContext('2d');
  b.fillStyle = theme.palette[0];
  b.fillRect(0,0,qr.size,qr.size);
  const inset = Math.floor((qr.size-code.width)/2);
  b.drawImage(code,inset,inset);
  b.font = `800 30px ${theme.display}`;
  b.textAlign = 'center';
  b.fillText(c.call,qr.size/2,qr.size+42,qr.size);
  const invite = surface(1810,500), text = invite.getContext('2d');
  text.textAlign = 'center';
  text.fillStyle = theme.palette[2];
  text.font = `900 210px ${theme.display}`;
  text.fillText(c.call,905,234,1790);
  text.fillStyle = theme.palette[5];
  text.font = `700 115px ${theme.lettering}`;
  text.fillText(c.invitation,905,407,1650);
  return (ctx,empty,t) => {
    ctx.drawImage(brand,0,0);
    ctx.drawImage(block,qx,qy);
    if (empty) draw(ctx,invite,W/2,H/2+Math.sin(t*.55)*12,1810,-.07);
  };
}
function draw(ctx,bitmap,x,y,width,angle) {
  ctx.setTransform(Math.cos(angle),Math.sin(angle),-Math.sin(angle),Math.cos(angle),x,y);
  const h = width*bitmap.height/bitmap.width;
  ctx.drawImage(bitmap,-width/2,-h/2,width,h);
  ctx.resetTransform();
}
const release = bitmap => { if (bitmap) bitmap.width = bitmap.height = 1; };

export async function scene(canvas,withUI = true) {
  const [logo,art] = await Promise.all([image(theme.logo),
    Promise.all(cfg.decorations.map(d => image('/assets/decorations/'+d.file))),fonts]);
  const label = withUI ? labels(logo) : null;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d',{alpha:false});
  let place = placement(), items = new Map(), features = new Map();
  let last = performance.now(), idle = last, animation;

  function feature(ids,now,refocus = false) {
    if (!ids.length) return;
    idle = now;
    if (!refocus) for (const [id,f] of features) if (f.refocus) {
      release(f.bitmap);
      features.delete(id);
    }
    for (const id of ids) {
      const item = items.get(id);
      if (!item) continue;
      if (features.size >= 48) { item.pulse = now; continue; }
      features.set(id,{start:now,refocus,bitmap:surface(1,1),progress:-1});
    }
  }
  function update(records,incoming = []) {
    const rows = [...records.values()].sort((a,b)=>a.id-b.id);
    const count = rows.length;
    if (count < items.size) place = placement();
    const positions = place(count), next = new Map();
    // Texture bands keep aggregate memory small as the crowd grows.
    const resolution = count <= 24 ? 720 : count <= 120 ? 360 : count <= 400 ? 216 : 136;
    const cap = Math.min(cfg.maxSize,Math.sqrt(W*H/Math.max(1,count)) * 1.08);
    rows.forEach((row,i) => {
      if (row.is_hidden) return; // preserve the slot across hide, reload and restore
      const slot = positions[i];
      let item = items.get(row.id);
      if (!item || item.row.seed !== row.seed) {
        item = {row,phase:(row.seed % 6283)/1000,speed:.18+(row.seed%129)*.0017};
      }
      if (item.bitmap?.width !== resolution) {
        release(item.bitmap);
        item.bitmap = render(row,resolution);
      }
      const ratio = item.bitmap.height/item.bitmap.width;
      item.slot = slot;
      // A long drawing+caption may need to go below the preferred minimum near
      // the edge. Leave room for the full rotated rectangle and its drift.
      const fit = Math.min(2*Math.min(slot.x,W-slot.x)/(1.13+.13*ratio),
        2*Math.min(slot.y,H-slot.y)/(1.04*ratio+.23));
      item.target = Math.min(fit,Math.max(cfg.minSize, Math.min(cap,slot.space*Math.min(.82,.62/ratio))*row.scale));
      item.size ??= item.target;
      next.set(row.id,item);
    });
    for (const [id,item] of items) if (!next.has(id)) {
      release(item.bitmap);
      release(features.get(id)?.bitmap);
      features.delete(id);
    }
    items = next;
    feature(incoming,performance.now());
    canvas.dataset.count = items.size;
  }
  function frame(now,still = false) {
    const dt = Math.min(100,now-last), t = now*.001*cfg.motion;
    last = now;
    if (!still && cfg.idleMs && now-idle > cfg.idleMs && items.size && !features.size)
      feature([[...items.keys()][Math.floor(Math.random()*items.size)]],now,true);
    ctx.fillStyle = theme.background;
    ctx.fillRect(0,0,W,H);
    cfg.decorations.forEach((d,i)=>{
      if (!art[i]) return;
      const tick = d.animate ? t : 0;
      const amp = d.animate ? d.amplitude*cfg.motion : 0;
      ctx.globalAlpha = d.opacity;
      draw(ctx,art[i],d.x*W+Math.sin(tick*d.drift)*amp,d.y*H+Math.cos(tick*d.drift)*amp,d.size,tick*d.spin);
    });
    let focus = 0;
    for (const [id,f] of features) {
      const age = now-f.start;
      f.settle = smooth((age-cfg.featureMs)/cfg.settleMs);
      if (f.settle >= 1) { release(f.bitmap); features.delete(id); }
      else focus = Math.max(focus,smooth(age/550)*(1-f.settle));
    }
    ctx.globalAlpha = 1-.71*focus;
    for (const [id,item] of items) {
      const {slot,phase,speed,row} = item;
      const a = t*speed+phase;
      item.size = still ? item.target : lerp(item.size,item.target,1-Math.exp(-dt/450));
      const amount = Math.min(42,item.size*.045)*cfg.motion;
      item.x = slot.x + amount*Math.sin(a);
      item.y = slot.y + amount*Math.cos(a*1.32+phase);
      item.angle = row.rotation+Math.sin(a*.72)*.033*cfg.motion;
      item.width = item.size*(1+Math.cos(a*1.3)*.033*cfg.motion);
      if (features.has(id)) continue;
      const pulse = item.pulse && now-item.pulse < cfg.featureMs;
      if (pulse) ctx.globalAlpha = 1;
      draw(ctx,item.bitmap,item.x,item.y,item.width*(pulse?1.18:1),item.angle);
      if (pulse) ctx.globalAlpha = 1-.71*focus;
    }
    ctx.globalAlpha = 1;
    const n = features.size, cols = Math.min(n,Math.ceil(Math.sqrt(n*2))), rows = Math.ceil(n/cols);
    const cell = Math.min(1320,3150/cols,1320/rows);
    let i = 0;
    for (const [id,f] of features) {
      const item = items.get(id), age = now-f.start;
      const col = i%cols, line = Math.floor(i/cols);
      const x = W/2 + (col-(Math.min(cols,n-line*cols)-1)/2)*cell;
      const y = H/2 + (line-(rows-1)/2)*cell;
      const enter = smooth(age/600);
      f.x = lerp(f.x ?? (f.refocus ? item.x : x),x,1-Math.exp(-dt/160));
      f.y = lerp(f.y ?? (f.refocus ? item.y : y),y,1-Math.exp(-dt/160));
      const width = Math.round(Math.min(1440,cell));
      const progress = f.refocus || !item.row.drawing_json.length ? 1 : clamp(age/Math.max(1,cfg.replayMs));
      if (f.progress !== progress || f.bitmap.width !== width) {
        render(item.row,width,progress,f.bitmap);
        f.progress = progress;
      }
      f.width = lerp(f.width ?? (f.refocus ? item.width : 0),cell*.9,1-Math.exp(-dt/140));
      const size = f.width*(f.refocus?1:enter);
      draw(ctx,f.bitmap,lerp(f.x,item.x,f.settle),lerp(f.y,item.y,f.settle),
        lerp(size,item.width,f.settle),item.angle*f.settle);
      i++;
    }
    label?.(ctx,!items.size,t);
  }
  function play(now = performance.now()) {
    frame(now);
    animation = requestAnimationFrame(play);
  }
  return {update,play,frame,dispose() {
    cancelAnimationFrame(animation);
    for (const i of items.values()) release(i.bitmap);
    for (const f of features.values()) release(f.bitmap);
    items.clear(); features.clear();
  }};
}

export async function mount() {
  const canvas = surface(W,H);
  document.querySelector('main').prepend(canvas);
  const view = await scene(canvas);
  view.play();
  let cursorTimer,lock;
  const wake = async () => {
    try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {}
  };
  document.addEventListener('visibilitychange',()=> { if (!document.hidden) wake(); });
  window.addEventListener('pointermove',()=> {
    document.body.classList.remove('quiet');
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(()=>document.body.classList.add('quiet'),1800);
  });
  window.dispatchEvent(new Event('pointermove'));
  const fullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(()=>{});
    else document.exitFullscreen?.().catch(()=>{});
    wake();
  };
  canvas.onclick = fullscreen;
  window.addEventListener('keydown',e=> { if (e.key.toLowerCase()==='f') fullscreen(); });
  wake();
  return {...view,fullscreen};
}
