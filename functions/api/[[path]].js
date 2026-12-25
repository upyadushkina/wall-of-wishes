import { artwork, editor, theme } from '../../public/js/config.js';

const encoder = new TextEncoder();
const encode = value => encoder.encode(value);
const hex = buffer => Array.from(new Uint8Array(buffer), n => n.toString(16).padStart(2, '0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const send = (data, status = 200, headers = {}) => Response.json(data, { status, headers: {
  'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', ...headers,
} });
function fail(status, error) { throw send({error}, status); }

async function readBody(request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin ||
      !/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type') || '')) fail(403,'origin');
  if (!request.body) fail(400,'invalid');
  const reader = request.body.getReader(), decoder = new TextDecoder();
  let bytes = 0, raw = '';
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > editor.maxBytes) { await reader.cancel(); fail(413,'invalid'); }
    raw += decoder.decode(value, {stream:true});
  }
  let body;
  try { body = JSON.parse(raw + decoder.decode()); } catch { fail(400,'invalid'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400,'invalid');
  return body;
}
async function rateKey(db) {
  let row;
  try {
    row = await db.prepare('SELECT secret FROM rate_key WHERE id=1').first();
  } catch (e) {
    if (!/no such table: rate_key/i.test(e.message)) throw e;
  }
  if (!row) {
    const result = await db.batch([
      db.prepare('CREATE TABLE IF NOT EXISTS rate_key (id INTEGER PRIMARY KEY CHECK(id=1),secret TEXT NOT NULL)'),
      db.prepare('INSERT OR IGNORE INTO rate_key(id,secret) VALUES(1,?)').bind(random()),
      db.prepare('SELECT secret FROM rate_key WHERE id=1'),
    ]);
    row = result.at(-1).results[0];
  }
  return crypto.subtle.importKey('raw',encode(row.secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
}
async function limit(request, env, tight) {
  const minute = Math.floor(Date.now() / 60000);
  const bucket = `rate:${tight}:${minute}:${request.headers.get('CF-Connecting-IP') || 'local'}`;
  const key = hex(await crypto.subtle.sign('HMAC',await rateKey(env.DB),encode(bucket)));
  const [, count] = await env.DB.batch([
    env.DB.prepare('DELETE FROM throttle WHERE expires <= ?').bind(minute),
    env.DB.prepare(`INSERT INTO throttle VALUES (?, ?, 1)
      ON CONFLICT(bucket) DO UPDATE SET hits = hits + 1 RETURNING hits`).bind(key, minute+1),
  ]);
  if (count.results[0].hits > (tight ? 120 : 90)) fail(429,'busy');
}
function validate({submission_id, text_content, text_color, drawing_json}) {
  const validColor = color => theme.palette.includes(color);
  if (typeof submission_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(submission_id) ||
      typeof text_content !== 'string' || [...text_content].length > editor.limit ||
      /[\x00-\x08\x0b-\x1f\x7f]/.test(text_content) || !validColor(text_color) ||
      !Array.isArray(drawing_json) || drawing_json.length > editor.maxStrokes) fail(400,'invalid');
  let count = 0;
  const strokes = drawing_json.map(s => {
    if (!s || !['pen','eraser'].includes(s.tool) || !validColor(s.color) ||
        !(s.tool === 'pen' ? editor.weights.includes(s.width) : s.width === editor.eraser) ||
        !Array.isArray(s.points) || !s.points.length ||
        (count += s.points.length) > editor.maxPoints ||
        !s.points.every(p => Array.isArray(p) && p.length === 2 &&
          p.every(n => Number.isFinite(n) && n >= 0 && n <= 1))) fail(400,'invalid');
    return {tool:s.tool, color:s.color, width:s.width, points:s.points};
  });
  const text = text_content.trim();
  if (!/[^\s\p{Cf}]/u.test(text) && !strokes.some(s => s.tool === 'pen')) fail(400,'empty');
  return [submission_id, text, JSON.stringify(strokes), text_color];
}
async function submit(db, body) {
  const fields = validate(body);
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const [, result] = await db.batch([
    db.prepare(`INSERT INTO wishes(submission_id,text_content,drawing_json,text_color,seed,scale,rotation,is_hidden)
      SELECT ?,?,?,?,?,?,?,0 FROM settings WHERE id=1 AND paused=0
      ON CONFLICT(submission_id) DO NOTHING`).bind(...fields, seed, .9 + Math.random()*.15, (Math.random()-.5)*.18),
    db.prepare('SELECT id,text_content,drawing_json,text_color,revision FROM wishes WHERE submission_id=?').bind(fields[0]),
  ]);
  const row = result.results[0];
  if (!row) fail(423,'closed');
  if (!row.revision) fail(503,'schema');
  if (fields[1] !== row.text_content || fields[2] !== row.drawing_json || fields[3] !== row.text_color)
    fail(409,'invalid');
  return send({id:row.id});
}
async function moderateArt(db,key,hidden) {
  if (!artwork.some(item=>item.key === key)) fail(400,'invalid');
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS hidden_art (asset TEXT PRIMARY KEY)'),
    db.prepare(hidden ? 'INSERT OR IGNORE INTO hidden_art(asset) VALUES (?)'
      : 'DELETE FROM hidden_art WHERE asset=?').bind(key),
    db.prepare('UPDATE settings SET revision=revision+1 WHERE id=1'),
  ]);
  return send({ok:true});
}
async function getHiddenArt(db) {
  const table = await db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='hidden_art'").first();
  if (!table) return [];
  return (await db.prepare('SELECT asset FROM hidden_art').all()).results.map(row=>row.asset);
}
async function changes(db, url, full) {
  const since = Number(url.searchParams.get('since') || 0);
  if (!Number.isSafeInteger(since) || since < 0) fail(400,'invalid');
  const page = 32;
  const [state, data] = await db.batch([
    db.prepare('SELECT revision, paused FROM settings WHERE id=1'),
    db.prepare('SELECT * FROM wishes WHERE revision > ? ORDER BY revision LIMIT ?').bind(since,page+1),
  ]);
  if (!state.results.length) fail(503,'schema');
  const {revision,paused} = state.results[0], more = data.results.length > page;
  const wishes = data.results.slice(0,page).map(row => {
    if (!full && row.is_hidden) return {id:row.id,is_hidden:1,revision:row.revision};
    if (!full) delete row.submission_id;
    row.drawing_json = JSON.parse(row.drawing_json);
    return row;
  });
  const hiddenArt = more || since === revision ? undefined : await getHiddenArt(db);
  return send({wishes, hiddenArt, paused:Boolean(paused), more, cursor:more ? wishes.at(-1).revision : revision});
}
export async function onRequest({request,env}) {
  try {
    const url = new URL(request.url);
    const route = `${request.method} ${url.pathname}`;
    if (route === 'GET /api/wishes') return await changes(env.DB,url,false);
    const body = request.method === 'POST' ? await readBody(request) : null;
    if (route === 'POST /api/wishes') {
      await limit(request,env,false);
      return await submit(env.DB,body);
    }
    if (route === 'GET /api/moderation' && url.searchParams.get('check') === '1') {
      const schema = await env.DB.prepare(`SELECT COUNT(*) AS n FROM sqlite_schema
        WHERE (type='trigger' AND name IN ('wish_added','wish_moderated','paused_changed'))
        OR (type='table' AND name IN ('settings','wishes','throttle'))`).first();
      if (schema.n !== 6) fail(503,'schema');
    }
    if (route === 'GET /api/moderation') return await changes(env.DB,url,true);
    await limit(request,env,true);
    if (route === 'POST /api/moderate' && typeof body.art === 'string' && typeof body.hidden === 'boolean')
      return await moderateArt(env.DB,body.art,body.hidden);
    if (route === 'POST /api/moderate' && Number.isSafeInteger(body.id) && typeof body.hidden === 'boolean') {
      const result = await env.DB.prepare('UPDATE wishes SET is_hidden=? WHERE id=?')
        .bind(Number(body.hidden),body.id).run();
      if (!result.meta.changes) fail(404,'missing');
      return send({ok:true});
    }
    if (route === 'POST /api/settings' && typeof body.paused === 'boolean') {
      await env.DB.prepare('UPDATE settings SET paused=? WHERE id=1').bind(Number(body.paused)).run();
      return send({ok:true});
    }
    fail(404,'missing');
  } catch (e) {
    if (e instanceof Response) return e;
    if (!env.DB || /no such table|no such column/i.test(e.message)) return send({error:'schema'},503);
    return send({error:'failed'},503);
  }
}