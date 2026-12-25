import qrCode from './qr.js';
import {theme,wall as cfg,copy as c} from './config.js';
import {render,surface} from './paint.js';
import {placement,qrTopLeft} from './layout.js';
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
    const {x,y} = qrTopLeft(t);
    ctx.drawImage(block,x,y);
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

// Inspect only on tap. Reproduce the current frame's local transform in a
// small transparent patch. Transparent holes and erased strokes don't count.
function picker(canvas,targets) {
  const scratch = surface(25,25).getContext('2d',{willReadFrequently:true});
  return (clientX,clientY,touch = false)=>{
    const rect = canvas.getBoundingClientRect(), scale = rect.width/W;
    const x = (clientX-rect.left)/scale, y = (clientY-rect.top)/scale;
    let distance = touch ? 12 : 4, found;
    for (let i=targets.length-1;i>=0;i--) {
      const p = targets[i];
      const h = p.width*p.bitmap.height/p.bitmap.width;
      if (Math.hypot(p.x-x,p.y-y) > Math.hypot(p.width,h)/2 + distance/scale) continue;
      scratch.clearRect(0,0,25,25);
      draw(scratch,p.bitmap,12.5+(p.x-x)*scale,12.5+(p.y-y)*scale,p.width*scale,p.angle);
      const pixels = scratch.getImageData(0,0,25,25).data;
      for (let j=0;j<625;j++) {
        if (pixels[j*4+3] < 12) continue;
        const d = Math.hypot(j%25-12,Math.floor(j/25)-12);
        if (d===0) return p.id;
        if (d<distance) { distance = d; found = p.id; }
      }
    }
    return found;
  };
}

export async function scene(canvas,withUI = true,present = null,interactive = false) {
  const [logo,art] = await Promise.all([image(theme.logo),
    Promise.all(cfg.decorations.map(d => image('/assets/decorations/'+d.file))),fonts]);
  const label = withUI ? labels(logo) : null;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d',{alpha:false});
  let place = placement(), items = new Map(), features = new Map();
  let last = performance.now(), idle = last, animation;
  const targets = interactive ? [] : null;
  let hidden = new Set();
  function drawItem(id,bitmap,x,y,width,angle) {
    if (!width) return;
    draw(ctx,bitmap,x,y,width,angle);
    targets?.push({id,bitmap,x,y,width,angle});
  }
  function setHiddenArt(ids) {
    hidden = new Set(ids);
    canvas.dataset.hiddenArt = [...hidden].sort().join(',');
  }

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
    if (targets) targets.length = 0;
    // Wall clock keeps /wall/left and /wall/right aligned; exports use a settled pose.
    const clock = still ? 0 : Date.now();
    const dt = Math.min(100,now-last), t = clock*.001*cfg.motion;
    last = now;
    if (!still && cfg.idleMs && now-idle > cfg.idleMs && items.size && !features.size)
      feature([[...items.keys()][Math.floor(clock/cfg.idleMs)%items.size]],now,true);
    ctx.fillStyle = theme.background;
    ctx.fillRect(0,0,W,H);
    cfg.decorations.forEach((d,i)=>{
      if (!art[i] || hidden.has(d.file)) return;
      const tick = d.animate ? t : 0;
      const amp = d.animate ? d.amplitude*cfg.motion : 0;
      ctx.globalAlpha = d.opacity;
      drawItem(d.file,art[i],d.x*W+Math.sin(tick*d.drift)*amp,d.y*H+Math.cos(tick*d.drift)*amp,d.size,tick*d.spin);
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
      drawItem(id,item.bitmap,item.x,item.y,item.width*(pulse?1.18:1),item.angle);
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
      drawItem(id,f.bitmap,lerp(f.x,item.x,f.settle),lerp(f.y,item.y,f.settle),
        lerp(size,item.width,f.settle),item.angle*f.settle);
      i++;
    }
    label?.(ctx,!items.size,t);
    if (label && logo && !hidden.has('logo')) drawItem('logo',logo,158,76+86*logo.height/logo.width,172,0);
  }
  function play(now = performance.now()) {
    frame(now);
    present?.();
    animation = requestAnimationFrame(play);
  }
  return {update,play,frame,setHiddenArt,pick:targets && picker(canvas,targets),dispose() {
    cancelAnimationFrame(animation);
    for (const i of items.values()) release(i.bitmap);
    for (const f of features.values()) release(f.bitmap);
    items.clear(); features.clear();
    if (targets) targets.length = 0;
  }};
}

// Each window owns its fullscreen gesture and wake lock, never its own clock.
function projectionControls(win) {
  const doc = win.document;
  let cursorTimer,lock;
  const wake = async () => {
    try { if (!lock || lock.released) lock = await win.navigator.wakeLock?.request('screen'); } catch {}
  };
  doc.addEventListener('visibilitychange',()=> { if (!doc.hidden) wake(); });
  const pointer = () => {
    doc.body.style.cursor = '';
    win.clearTimeout(cursorTimer);
    cursorTimer = win.setTimeout(()=>{ doc.body.style.cursor = 'none'; },1800);
  };
  win.addEventListener('pointermove',pointer);
  pointer();
  const fullscreen = () => {
    if (!doc.fullscreenElement) doc.documentElement.requestFullscreen?.().catch(()=>{});
    else doc.exitFullscreen?.().catch(()=>{});
    wake();
  };
  doc.addEventListener('click',e=> { if (e.target.tagName === 'CANVAS') fullscreen(); });
  win.addEventListener('keydown',e=> { if (!e.repeat && e.key.toLowerCase()==='f') fullscreen(); });
  wake();
  return fullscreen;
}

function wallHalf() {
  const parts = location.pathname.replace(/\/+$/,'').split('/').filter(Boolean);
  const leaf = parts.at(-1);
  if (leaf !== 'left' && leaf !== 'right') return null;
  if (parts.length === 1 || (parts.length === 2 && parts[0] === 'wall')) return leaf;
  return null;
}

export async function mount() {
  const canvas = surface(W,H);
  document.querySelector('main').prepend(canvas);
  const fullscreen = projectionControls(window);
  const split = await import('./split.js');
  let present = null;
  const half = wallHalf();
  if (half) {
    present = split.soloHalf(canvas, half);
    document.title = `${c.split[half]} · ${c.title}`;
  } else if (new URLSearchParams(location.search).get('split') === '1') {
    present = split.splitDisplay(canvas, projectionControls);
  }
  const view = await scene(canvas,true,present);
  view.play();
  return {...view,fullscreen};
}
