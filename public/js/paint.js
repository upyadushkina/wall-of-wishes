import {theme} from './config.js';

export const W = 720, H = 420;
export function surface(width,height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
}
export function paint(ctx, strokes, fraction = 1) {
  let left = Math.ceil(strokes.reduce((n,s) => n+s.points.length,0)*fraction);
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const {points,width,tool,color} of strokes) {
    if (left <= 0) break;
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    const [x,y] = points[0];
    if (Math.min(left,points.length) === 1) {
      ctx.arc(x*W,y*H,width/2,0,Math.PI*2);
      ctx.fill();
    } else {
      ctx.moveTo(x*W,y*H);
      for (let i=1;i<Math.min(left,points.length);i++) ctx.lineTo(points[i][0]*W,points[i][1]*H);
      ctx.stroke();
    }
    left -= points.length;
  }
  ctx.restore();
}
const measure = surface(1,1).getContext('2d');
const layouts = new WeakMap();
function linesAt(text,size) {
  measure.font = `600 ${size}px ${theme.lettering}`;
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/u)) {
    if (line && measure.measureText(`${line} ${word}`).width > W-42) {
      lines.push(line);
      line = '';
    }
    if (line) line += ' ';
    for (const char of word) {
      if (measure.measureText(line+char).width > W-42) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}
function layout(row) {
  if (layouts.has(row)) return layouts.get(row);
  const drawing = row.drawing_json.length > 0;
  const top = drawing ? H : 0;
  let size = drawing ? 60 : 98, lines;
  do {
    lines = linesAt(row.text_content,size);
    if (lines.length * size * 1.22 <= (drawing ? 255 : H) || size <= 30) break;
    size -= 4;
  } while (true);
  const step = Math.ceil(size*1.24);
  const result = {lines,size,step,top,height:top + (lines.length ? 24+lines.length*step : 0)};
  layouts.set(row,result);
  return result;
}
// The editor, projector, admin thumbnails and exports use the same layout.
export function render(row,width = W,fraction = 1,canvas = surface(1,1)) {
  const {lines,size,step,top,height} = layout(row);
  const scale = width/W;
  const scaledHeight = Math.max(1,Math.ceil(height*scale));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== scaledHeight) canvas.height = scaledHeight;
  const ctx = canvas.getContext('2d');
  ctx.resetTransform();
  ctx.clearRect(0,0,width,scaledHeight);
  ctx.scale(scale,scale);
  if (top) paint(ctx,row.drawing_json,fraction);
  ctx.fillStyle = row.text_color;
  ctx.font = `600 ${size}px ${theme.lettering}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line,i) => ctx.fillText(line,W/2,top+12+(i+.5)*step,W-24));
  return canvas;
}

export function svg(row) {
  const {lines,size,step,top,height} = layout(row);
  let art = '', defs = '';
  row.drawing_json.forEach(({tool,color,width,points},i) => {
    const coords = points.map(([x,y]) => `${(x*W).toFixed(2)},${(y*H).toFixed(2)}`);
    const erase = tool === 'eraser';
    const stroke = `<path fill="none" stroke="${erase?'black':color}" stroke-width="${width}" d="M${coords.join(' L')}${coords.length===1?'h.001':''}"/>`;
    if (!erase) art += stroke;
    else {
      defs += `<mask id="cut${i}"><rect width="${W}" height="${H}" fill="white"/>${stroke}</mask>`;
      art = `<g mask="url(#cut${i})">${art}</g>`;
    }
  });
  const text = lines.map((line,i) => `<text x="${W/2}" y="${top+12+(i+.5)*step}" fill="${row.text_color}" dominant-baseline="central" text-anchor="middle" font-family="${theme.lettering}" font-size="${size}" font-weight="600">${line.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</text>`).join('');
  return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" width="${W}" height="${height}" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}<clipPath id="paper"><rect width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#paper)">${art}</g>${text}</svg>`],{type:'image/svg+xml'});
}
