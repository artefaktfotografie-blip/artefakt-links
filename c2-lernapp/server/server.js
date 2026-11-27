// C2-Lernapp: kleiner Server ohne Zusatzpakete (Node.js >= 20).
// Liefert die App aus und speichert Lernstand, Feedback und Sprachaufnahmen in DATA_DIR.
'use strict';

const http = require('http');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 8080);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const PUBLIC_DIR = path.resolve(process.env.PUBLIC_DIR || path.join(__dirname, '..', 'public'));
const STUDENT = (process.env.SCHUELER_NAME || 'tasha').toLowerCase();
const TEACHER = (process.env.LEHRER_NAME || 'lehrer').toLowerCase();
const STUDENT_PW = process.env.SCHUELER_PASSWORT || '';
const TEACHER_PW = process.env.LEHRER_PASSWORT || '';
const TOKEN_DAYS = 180;

const MAX_JSON = 4 * 1024 * 1024;
const MAX_AUDIO = 25 * 1024 * 1024;

// Zugangsdaten: entweder aus der .env (beide Passwörter gesetzt) oder beim ersten Öffnen im Browser festgelegt.
const ENV_ZUGANG = STUDENT_PW.length >= 8 && TEACHER_PW.length >= 8;
if (!ENV_ZUGANG && (STUDENT_PW || TEACHER_PW)) {
  console.error('FEHLER: SCHUELER_PASSWORT und LEHRER_PASSWORT brauchen je mindestens 8 Zeichen (oder beide leer lassen für die Einrichtung im Browser).');
  process.exit(1);
}

fs.mkdirSync(path.join(DATA_DIR, 'aufnahmen'), { recursive: true });

// Geheimer Schlüssel für Anmelde-Tokens: einmal erzeugen und im Datenordner behalten.
const secretFile = path.join(DATA_DIR, 'geheim.key');
let SECRET;
try { SECRET = fs.readFileSync(secretFile); }
catch { SECRET = crypto.randomBytes(32); fs.writeFileSync(secretFile, SECRET, { mode: 0o600 }); }

function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return { salt, hash: crypto.scryptSync(String(pw), salt, 32).toString('hex') };
}
function checkPw(u, pw) {
  const h = crypto.scryptSync(String(pw), u.salt, 32); const ref = Buffer.from(u.hash, 'hex');
  return ref.length === h.length && crypto.timingSafeEqual(ref, h);
}
const zugangFile = path.join(DATA_DIR, 'zugang.json');
let USERS = {};
if (ENV_ZUGANG) {
  USERS = { [STUDENT]: { role: 'student', ...hashPw(STUDENT_PW) }, [TEACHER]: { role: 'teacher', ...hashPw(TEACHER_PW) } };
} else {
  try { USERS = JSON.parse(fs.readFileSync(zugangFile, 'utf8')); } catch { USERS = {}; }
  if (!Object.keys(USERS).length) console.log('Noch keine Zugänge: Bitte die App im Browser öffnen und die Passwörter festlegen.');
}
const einrichtungOffen = () => Object.keys(USERS).length === 0;

// ---------- Hilfsfunktionen ----------
const b64u = (buf) => Buffer.from(buf).toString('base64url');
function sign(payload) {
  const body = b64u(JSON.stringify(payload));
  const mac = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return body + '.' + mac;
}
function verify(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const expect = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  const a = Buffer.from(mac || ''), b = Buffer.from(expect);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.exp || p.exp < Date.now() || !USERS[p.u]) return null;
    return p;
  } catch { return null; }
}
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

async function readJson(file, fallback) {
  try { return JSON.parse(await fsp.readFile(path.join(DATA_DIR, file), 'utf8')); }
  catch { return fallback; }
}
let writeChain = Promise.resolve();
function writeJson(file, data) {
  // Nacheinander und atomar schreiben (erst Temp-Datei, dann umbenennen).
  writeChain = writeChain.then(async () => {
    const target = path.join(DATA_DIR, file);
    const tmp = target + '.' + process.pid + '.tmp';
    await fsp.writeFile(tmp, JSON.stringify(data));
    await fsp.rename(tmp, target);
  });
  return writeChain;
}

function send(res, status, obj, headers = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(body);
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('zu groß'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJsonBody(req) {
  const buf = await readBody(req, MAX_JSON);
  try { return JSON.parse(buf.toString('utf8') || '{}'); }
  catch { throw Object.assign(new Error('ungültiges JSON'), { status: 400 }); }
}
function auth(req) {
  const h = req.headers['authorization'] || '';
  return verify(h.startsWith('Bearer ') ? h.slice(7) : '');
}

// Einfache Bremse gegen Passwort-Raten: 10 Versuche pro 15 Minuten und IP.
const attempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  attempts.set(ip, list);
  return list.length >= 10;
}


// ---------- Wörterbuch Deutsch–Englisch (Ding/BEOLINGUS, GPL-2+) ----------
const zlib = require('zlib');
let WB = null, wbLaden = null;
const clean = (s) => s.toLowerCase().replace(/\[[^\]]*\]|\{[^}]*\}|\([^)]*\)/g, ' ')
  .replace(/\b(sb|sth|jdm|jdn|jds|etw)\b\.?/g, ' ').replace(/^\s*to\s+/, '').replace(/[.,!?"„“]/g, ' ').replace(/\s+/g, ' ').trim();
function ladeWoerterbuch() {
  if (WB) return Promise.resolve(WB);
  if (wbLaden) return wbLaden;
  wbLaden = (async () => {
    const t0 = Date.now();
    const raw = zlib.gunzipSync(await fsp.readFile(path.join(__dirname, 'woerterbuch', 'de-en.tsv.gz'))).toString('utf8');
    const zeilen = raw.split('\n').filter(Boolean);
    const de = new Map(), en = new Map();
    const add = (map, k, i) => { if (!k || k.length > 60) return; const a = map.get(k); if (a) { if (a.length < 40) a.push(i); } else map.set(k, [i]); };
    zeilen.forEach((z, i) => {
      const [w, , e] = z.split('\t');
      add(de, clean(w), i);
      (e || '').split(/;|\|/).forEach((t) => add(en, clean(t), i));
    });
    WB = { zeilen, de, en, deKeys: [...de.keys()].sort(), enKeys: [...en.keys()].sort() };
    console.log(`Wörterbuch geladen: ${zeilen.length} Einträge in ${Date.now() - t0} ms`);
    return WB;
  })();
  return wbLaden;
}
function prefix(keys, q, n) {
  let lo = 0, hi = keys.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (keys[mid] < q) lo = mid + 1; else hi = mid; }
  const out = [];
  for (let i = lo; i < keys.length && out.length < n && keys[i].startsWith(q); i++) if (keys[i] !== q) out.push(keys[i]);
  return out.sort((a, b) => a.length - b.length);
}
function suche(map, keys, q) {
  const treffer = []; const gesehen = new Set();
  const push = (i, exakt) => { if (!gesehen.has(i) && treffer.length < 25) { gesehen.add(i); treffer.push({ i, exakt }); } };
  (map.get(q) || []).forEach((i) => push(i, true));
  if (treffer.length < 25) prefix(keys, q, 12).forEach((k) => map.get(k).forEach((i) => push(i, false)));
  return treffer;
}
function eintrag(z, exakt) { const [de, info, en] = z.split('\t'); return { de, info, en, exakt }; }
// Treffer sortieren: exakte zuerst, dann kurze Stichwörter, Fachsprache nach hinten.
function sortiere(liste, feld) {
  const fach = /\[(techn|mach|chem|med|biol|bot|zool|geol|jur|econ|fin|mil|comp|electr|phys|math|adm|mus|agr|constr|textil|transp|aviat|naut|min|ornith|pharm|anat|cook|statist|telco|ling)\.\]/;
  return liste.sort((a, b) => (b.exakt - a.exakt) || ((fach.test(a.info + a.en) ? 1 : 0) - (fach.test(b.info + b.en) ? 1 : 0)) || (clean(a[feld]).length - clean(b[feld]).length));
}

// ---------- API ----------
async function api(req, res, url) {
  const p = url.pathname;
  const m = req.method;

  if (p === '/api/gesundheit') return send(res, 200, { ok: true });

  if (p === '/api/einrichtung') {
    if (m === 'GET') return send(res, 200, { offen: einrichtungOffen() });
    if (m === 'POST') {
      if (!einrichtungOffen()) return send(res, 403, { fehler: 'Die App ist bereits eingerichtet.' });
      const b = await readJsonBody(req);
      const sName = String(b.schuelerName || '').trim().toLowerCase();
      const lName = String(b.lehrerName || 'lehrer').trim().toLowerCase();
      const re = /^[a-z0-9._-]{2,30}$/;
      if (!re.test(sName) || !re.test(lName)) return send(res, 400, { fehler: 'Benutzernamen: 2–30 Zeichen, nur Kleinbuchstaben, Ziffern, Punkt, Bindestrich.' });
      if (sName === lName) return send(res, 400, { fehler: 'Die beiden Benutzernamen müssen verschieden sein.' });
      if (String(b.schuelerPasswort || '').length < 8 || String(b.lehrerPasswort || '').length < 8) return send(res, 400, { fehler: 'Jedes Passwort braucht mindestens 8 Zeichen.' });
      if (b.schuelerPasswort === b.lehrerPasswort) return send(res, 400, { fehler: 'Bitte zwei verschiedene Passwörter verwenden.' });
      USERS = { [sName]: { role: 'student', ...hashPw(b.schuelerPasswort) }, [lName]: { role: 'teacher', ...hashPw(b.lehrerPasswort) } };
      fs.writeFileSync(zugangFile, JSON.stringify(USERS), { mode: 0o600 });
      console.log('Einrichtung abgeschlossen für', sName, 'und', lName);
      return send(res, 200, { ok: true });
    }
  }

  if (p === '/api/login' && m === 'POST') {
    const ip = req.socket.remoteAddress || '?';
    if (tooManyAttempts(ip)) return send(res, 429, { fehler: 'Zu viele Versuche. Bitte in 15 Minuten noch einmal.' });
    const { benutzer, passwort } = await readJsonBody(req);
    const name = String(benutzer || '').trim().toLowerCase();
    const u = USERS[name];
    if (!u || !checkPw(u, passwort || '')) {
      attempts.get(ip).push(Date.now());
      return send(res, 401, { fehler: 'Benutzername oder Passwort stimmt nicht.' });
    }
    const token = sign({ u: name, r: u.role, exp: Date.now() + TOKEN_DAYS * 864e5 });
    return send(res, 200, { token, rolle: u.role, benutzer: name });
  }

  const who = auth(req);
  if (!who) return send(res, 401, { fehler: 'Bitte neu anmelden.' });

  // Lernstand: Schülerin liest und schreibt, Lehrer liest.
  if (p === '/api/lernstand') {
    if (m === 'GET') {
      const st = await readJson('lernstand.json', null);
      return send(res, 200, { lernstand: st });
    }
    if (m === 'PUT') {
      if (who.r !== 'student') return send(res, 403, { fehler: 'Nur die Schülerin kann ihren Lernstand speichern.' });
      const { lernstand } = await readJsonBody(req);
      if (!lernstand || typeof lernstand !== 'object') return send(res, 400, { fehler: 'Lernstand fehlt.' });
      const alt = await readJson('lernstand.json', null);
      // Ältere Stände überschreiben keinen neueren (z. B. altes Gerät).
      if (alt && alt.geaendert && lernstand.geaendert && lernstand.geaendert < alt.geaendert) {
        return send(res, 409, { fehler: 'Auf dem Server liegt ein neuerer Stand.', lernstand: alt });
      }
      lernstand.serverZeit = Date.now();
      await writeJson('lernstand.json', lernstand);
      return send(res, 200, { ok: true, serverZeit: lernstand.serverZeit });
    }
  }

  // Feedback: Lehrer schreibt, beide lesen.
  if (p === '/api/feedback') {
    if (m === 'GET') return send(res, 200, { feedback: await readJson('feedback.json', []) });
    if (m === 'POST') {
      if (who.r !== 'teacher') return send(res, 403, { fehler: 'Nur der Lehrer kann Feedback geben.' });
      const b = await readJsonBody(req);
      const fehler = Array.isArray(b.fehler) ? b.fehler.slice(0, 100).map((f) => ({
        falsch: String(f.falsch || '').slice(0, 500),
        richtig: String(f.richtig || '').slice(0, 500),
        regel: String(f.regel || '').slice(0, 500),
      })).filter((f) => f.falsch && f.richtig) : [];
      const eintrag = {
        id: crypto.randomUUID(),
        zu: String(b.zu || '').slice(0, 100),
        art: ['aufnahme', 'test'].includes(b.art) ? b.art : 'text',
        bewertung: b.art === 'test' && b.bewertung && typeof b.bewertung === 'object'
          ? Object.fromEntries(Object.entries(b.bewertung).slice(0, 50).map(([k, v]) => [String(k).slice(0, 60), Math.max(0, Math.min(100, Number(v) || 0))])) : undefined,
        kommentar: String(b.kommentar || '').slice(0, 20000),
        note: b.note ? String(b.note).slice(0, 50) : '',
        fehler,
        zeit: Date.now(),
      };
      const list = await readJson('feedback.json', []);
      list.push(eintrag);
      await writeJson('feedback.json', list);
      return send(res, 200, { ok: true, eintrag });
    }
  }

  if (p === '/api/woerterbuch' && m === 'GET') {
    const q = clean(String(url.searchParams.get('q') || '').slice(0, 80));
    if (q.length < 2) return send(res, 400, { fehler: 'Bitte mindestens zwei Buchstaben eingeben.' });
    const wb = await ladeWoerterbuch();
    const deT = sortiere(suche(wb.de, wb.deKeys, q).map((t) => eintrag(wb.zeilen[t.i], t.exakt)), 'de');
    const enT = sortiere(suche(wb.en, wb.enKeys, q).map((t) => eintrag(wb.zeilen[t.i], t.exakt)), 'en');
    return send(res, 200, { q, deutsch: deT, englisch: enT, quelle: 'Ding / BEOLINGUS, TU Chemnitz (GPL-2+)' });
  }

  // Sprachaufnahmen
  if (p === '/api/aufnahmen' && m === 'GET') {
    return send(res, 200, { aufnahmen: await readJson('aufnahmen.json', []) });
  }
  if (p === '/api/aufnahmen' && m === 'POST') {
    if (who.r !== 'student') return send(res, 403, { fehler: 'Nur die Schülerin kann Aufnahmen hochladen.' });
    const typ = String(req.headers['content-type'] || '').split(';')[0];
    if (!/^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a|wav)$/.test(typ)) return send(res, 415, { fehler: 'Unbekanntes Audioformat.' });
    const buf = await readBody(req, MAX_AUDIO);
    if (buf.length < 100) return send(res, 400, { fehler: 'Die Aufnahme ist leer.' });
    const id = crypto.randomUUID();
    const ext = { 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/wav': 'wav' }[typ];
    await fsp.writeFile(path.join(DATA_DIR, 'aufnahmen', id + '.' + ext), buf);
    const meta = {
      id, datei: id + '.' + ext, typ,
      aufgabe: String(url.searchParams.get('aufgabe') || '').slice(0, 200),
      titel: String(url.searchParams.get('titel') || '').slice(0, 300),
      sekunden: Number(url.searchParams.get('sekunden')) || 0,
      zeit: Date.now(), groesse: buf.length,
    };
    const list = await readJson('aufnahmen.json', []);
    list.push(meta);
    await writeJson('aufnahmen.json', list);
    return send(res, 200, { ok: true, aufnahme: meta });
  }
  const am = p.match(/^\/api\/aufnahmen\/([0-9a-f-]{36})$/);
  if (am && m === 'GET') {
    const list = await readJson('aufnahmen.json', []);
    const meta = list.find((a) => a.id === am[1]);
    if (!meta) return send(res, 404, { fehler: 'Aufnahme nicht gefunden.' });
    const file = path.join(DATA_DIR, 'aufnahmen', meta.datei);
    const stat = await fsp.stat(file);
    res.writeHead(200, { 'Content-Type': meta.typ, 'Content-Length': stat.size, 'Cache-Control': 'private, max-age=86400' });
    fs.createReadStream(file).pipe(res);
    return;
  }

  return send(res, 404, { fehler: 'Unbekannte Adresse.' });
}

// ---------- Statische Dateien ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};
async function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(PUBLIC_DIR, '.' + rel);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  let stat;
  try { stat = await fsp.stat(file); } catch { stat = null; }
  if (stat && stat.isDirectory()) { res.writeHead(301, { Location: url.pathname + '/' }); return res.end(); }
  if (!stat) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Nicht gefunden'); }
  const ext = path.extname(file);
  const noCache = ext === '.html' || file.endsWith('sw.js') || ext === '.webmanifest';
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': noCache ? 'no-cache' : 'public, max-age=3600',
  });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; media-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'");
  res.setHeader('Permissions-Policy', 'microphone=(self), camera=()');
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return await serveStatic(req, res, url);
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) send(res, status, { fehler: status === 500 ? 'Serverfehler.' : e.message });
    else res.end();
  }
});

server.listen(PORT, () => console.log(`C2-Lernapp läuft auf Port ${PORT} (Daten: ${DATA_DIR})`));
