import {wall as cfg} from './config.js';
const {width:W,height:H,qr,motion} = cfg;
export const qrBlock = {w:qr.size,h:qr.size+62};

// Slow drift only under the fixed TANITS TOON / WALL OF WISHES header (870×260 band).
export function qrTopLeft(t) {
  const {w,h} = qrBlock;
  const m = t * motion;
  const brandW = 870, textLeft = 72, textCenter = textLeft + 270;
  const baseX = textCenter - w / 2, baseY = 208;
  const driftX = 88, driftY = 38;
  const minX = textLeft, maxX = brandW - w, minY = 198, maxY = 268;
  const x = Math.min(maxX, Math.max(minX, baseX + driftX * Math.sin(m * 0.23) * Math.cos(m * 0.12)));
  const y = Math.min(maxY, Math.max(minY, baseY + driftY * Math.sin(m * 0.18 + 0.9)));
  return {x,y,w,h};
}

export function random(seed) {
  let value = seed >>> 0;
  return () => (value = (Math.imul(value,1664525) + 1013904223) >>> 0) / 4294967296;
}

const ratio = .76;
const obstacles = [
  [0,0,865,250],
  ...cfg.decorations.map(d => {
    const radius = d.size/2 + d.amplitude*cfg.motion;
    return [d.x*W-radius,d.y*H-radius,radius*2,radius*2];
  }),
];
function clearance(x,y) {
  let edge = Math.min(x,W-x,y/ratio,(H-y)/ratio);
  for (const [left,top,w,h] of obstacles) {
    edge = Math.min(edge, Math.max(left-x,x-left-w,(top-y)/ratio,(y-top-h)/ratio));
  }
  return edge*2;
}
export function placement() {
  const points = [], cells = new Map(), step = 160;
  function nearby(x,y,radius,visit) {
    for (let i=Math.floor((x-radius)/step);i<=Math.floor((x+radius)/step);i++) {
      for (let j=Math.floor((y-radius*ratio)/step);j<=Math.floor((y+radius*ratio)/step);j++) {
        const cell = cells.get(i*100+j);
        if (cell) for (const p of cell) visit(p, Math.max(Math.abs(p.x-x),Math.abs(p.y-y)/ratio));
      }
    }
  }
  return n => {
    while (points.length < n) {
      const k = points.length;
      const rng = random(Math.imul(k+3,2654435761));
      const radius = Math.min(2000,Math.sqrt(W*H/(ratio*(k+1)))*1.75);
      let best;
      for (let i=0;i<56;i++) {
        const x = k ? W*rng() : W/2, y = k ? H*rng() : H/2;
        let space = Math.min(radius,clearance(x,y));
        if (best && space <= best.space) continue;
        nearby(x,y,space,(_,dist)=> { space = Math.min(space,dist); });
        if (!best || space > best.space) best = {x,y,space};
      }
      const {x,y} = best;
      nearby(x,y,1600,(p,dist)=> { p.space = Math.min(p.space,dist); });
      const id = Math.floor(x/step)*100+Math.floor(y/step);
      if (!cells.has(id)) cells.set(id,[]);
      cells.get(id).push(best);
      points.push(best);
    }
    return points;
  };
}