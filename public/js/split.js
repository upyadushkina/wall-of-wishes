import {theme,copy} from './config.js';

const text = copy.split;

// Optional Chromium enhancement. The parent stays where the operator put it.
// A denied permission, a single display or a browser restriction all leave a
// regular draggable window. No screen API is called for the manual button.
async function positionRight(popup) {
  try {
    const {screens,currentScreen} = await window.getScreenDetails();
    const next = screens.filter(s=>s.left > currentScreen.left).sort((a,b)=>a.left-b.left)[0];
    if (next && !popup.closed && popup.location.href === 'about:blank') {
      popup.moveTo(next.availLeft,next.availTop);
      popup.resizeTo(next.availWidth,next.availHeight);
    }
  } catch { /* manual positioning remains available */ }
}

function fitHalf(canvas, paneW, paneH, half, height) {
  const w = paneW, h = paneH;
  const scale = Math.min(w / half, h / height);
  canvas.style.width = `${Math.round(half * scale)}px`;
  canvas.style.height = `${Math.round(height * scale)}px`;
  canvas.style.top = `${Math.floor((h - Math.round(height * scale)) / 2)}px`;
}

function output(doc,side,w,h) {
  const canvas = doc.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.dataset.side = side;
  canvas.setAttribute('aria-label',text[side]);
  // Inset at the shared edge, never centre a half inside a wider display.
  canvas.style.cssText = `position:fixed;display:block;${side === 'left' ? 'right' : 'left'}:0`;
  return canvas.getContext('2d',{alpha:false});
}

export function splitDisplay(source,controls) {
  const half = source.width/2, height = source.height;
  const demo = document.querySelector('details');
  const panel = document.createElement('section');
  const auto = typeof window.getScreenDetails === 'function' && screen.isExtended !== false;
  const single = new URL(location.href);
  single.searchParams.delete('split');
  panel.lang = 'ru';
  panel.className = 'split-panel';
  panel.innerHTML = `<h1>${text.title}</h1>
    <p>${text.position}</p><p>${text.fullscreen}</p>
    ${demo ? `<p>${text.demo}</p>` : ''}
    <button class="primary" data-open>${text.open}</button>
    ${auto ? `<button data-auto>${text.auto}</button><small>${text.permission}</small>` : ''}
    <p role="status"></p><a>${text.single}</a>`;
  panel.querySelector('a').href = single.href;
  document.body.append(panel);
  const status = panel.querySelector('[role=status]');
  const title = document.title;
  if (demo) demo.hidden = true;
  let pair;

  function fit() {
    if (!pair || pair.popup.closed) return;
    const {popup,left,right} = pair;
    const w = Math.min(innerWidth,popup.innerWidth);
    const h = Math.min(innerHeight,popup.innerHeight);
    if (w <= 0 || h <= 0) return;
    for (const {canvas} of [left,right])
      fitHalf(canvas,w,h,half,height);
  }
  function reset() {
    if (!pair) return;
    pair.left.canvas.replaceWith(source);
    pair = null;
    document.title = title;
    panel.hidden = false;
    if (demo) demo.hidden = true;
    status.textContent = text.closed;
  }
  function openRight(automatic) {
    if (pair) return;
    // Synchronous user gesture. The child is only a display surface, with no
    // route, network dependency, subscription, animation or independent state.
    const popup = window.open('','_blank','popup,width=1040,height=817');
    if (!popup || popup.closed) { status.textContent = text.blocked; return; }
    const doc = popup.document;
    doc.title = `${text.right} · ${title}`;
    doc.body.style.cssText = `margin:0;overflow:hidden;background:${theme.background}`;
    const left = output(document,'left',half,height);
    const right = output(doc,'right',half,height);
    source.replaceWith(left.canvas);
    doc.body.append(right.canvas);
    controls(popup);
    pair = {left,right,popup};
    document.title = `${text.left} · ${title}`;
    panel.hidden = true;
    if (demo) demo.hidden = true;
    popup.addEventListener('resize',fit);
    popup.addEventListener('pagehide',()=>{ if (pair?.popup === popup) reset(); },{once:true});
    fit();
    if (automatic) positionRight(popup);
  }
  panel.querySelector('[data-open]').onclick = ()=>openRight(false);
  panel.querySelector('[data-auto]')?.addEventListener('click',()=>openRight(true));
  window.addEventListener('resize',fit);
  window.addEventListener('pagehide',()=>{
    const popup = pair?.popup;
    reset();
    if (popup && !popup.closed) popup.close();
  });

  // Called synchronously after rendering each panorama. Copy the two adjacent
  // source rectangles before the next animation frame can change any pixels.
  return () => {
    if (!pair) return;
    const {left,right,popup} = pair;
    if (popup.closed || !right.canvas.isConnected) { reset(); return; }
    left.drawImage(source,0,0,half,height,0,0,half,height);
    right.drawImage(source,half,0,half,height,0,0,half,height);
    if (left.canvas.dataset.count !== source.dataset.count)
      left.canvas.dataset.count = right.canvas.dataset.count = source.dataset.count;
  };
}

// One monitor per URL: render the full panorama off-screen, show the matching half.
export function soloHalf(source, side) {
  const half = source.width / 2, height = source.height;
  const display = output(document, side, half, height);
  source.hidden = true;
  document.querySelector('main').append(display.canvas);
  const fit = () => fitHalf(display.canvas, innerWidth, innerHeight, half, height);
  window.addEventListener('resize', fit);
  fit();
  const sx = side === 'left' ? 0 : half;
  return () => {
    display.drawImage(source, sx, 0, half, height, 0, 0, half, height);
    if (display.canvas.dataset.count !== source.dataset.count)
      display.canvas.dataset.count = source.dataset.count;
  };
}
