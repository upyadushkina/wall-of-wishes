import { theme, copy as c, syncMs } from './config.js';
export const $ = selector => document.querySelector(selector);
export const main = $('main');
$('link[rel=icon]').href = '/assets/decorations/06-eight-point-star.png';
for (const [key,value] of Object.entries({...theme, ...theme.palette})) {
  document.documentElement.style.setProperty(`--${key}`,value);
}
export const fonts = Promise.allSettled([
  document.fonts.load(`800 24px ${theme.display}`,'Make'),
  document.fonts.load(`600 24px ${theme.lettering}`,'Wish Երազանք Мечта'),
]);
export const brand = `<header class="brand">${theme.logo ? `<img src="${theme.logo}" alt="hosq">` : ''}
  <span>${c.event} <b>✳</b> ${c.title}</span></header>`;

export async function api(path, body) {
  const response = await fetch('/api/'+path, {
    cache:'no-store', signal:AbortSignal.timeout(18000),
    ...(body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {}),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('apiUnavailable');
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error),{status:response.status});
  return data;
}

// One sequential consumer per display: never advance past an incomplete page.
export function subscribe(path, receive, onError) {
  let timer, stopped = false, running = false, cursor = 0, initial = true, delay = syncMs;
  const records = new Map();
  async function poll() {
    if (running || stopped) return;
    clearTimeout(timer);
    running = true;
    try {
      let more;
      do {
        const data = await api(`${path}?since=${cursor}${initial && !cursor && path==='moderation' ? '&check=1' : ''}`);
        if (stopped) return;
        if (data.cursor < cursor) {
          records.clear(); initial = true; cursor = 0; more = true;
          continue;
        }
        const incoming = [];
        for (const row of data.wishes) {
          if (!initial && !records.has(row.id) && !row.is_hidden) incoming.push(row.id);
          records.set(row.id,row);
        }
        more = data.more;
        if (!initial || !more) receive(records, incoming, data, initial);
        cursor = data.cursor;
        if (!more) initial = false;
      } while (more);
      delay = syncMs;
    } catch (e) {
      delay = Math.min(delay*2,30000);
      if (!stopped) onError(e);
    } finally {
      running = false;
      if (!stopped) timer = setTimeout(poll,delay);
    }
  }
  window.addEventListener('online',poll);
  poll();
  return {poll, stop() {
    stopped = true;
    clearTimeout(timer);
    window.removeEventListener('online',poll);
  }};
}

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),30000);
}
export function png(canvas, filename) {
  return new Promise((resolve,reject) => canvas.toBlob(blob => {
    if (!blob) return reject(new Error('PNG'));
    download(blob,filename+'.png');
    resolve();
  }));
}
