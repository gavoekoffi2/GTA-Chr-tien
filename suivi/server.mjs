// Suivi des joueurs de Zion City : reçoit les visites, les parties et les avis, et sert le tableau de bord privé.
// Aucune dépendance : Node 22.13 ou plus récent (base SQLite intégrée). Aucune adresse IP n'est enregistrée.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const HERE = path.dirname(new URL(import.meta.url).pathname), DATA = process.env.DATA || path.join(HERE, 'data'), PORT = +(process.env.PORT || 8080), PASS = process.env.ADMIN_PASS || '';
const ORIGINS = (process.env.ORIGINS || 'https://gavoekoffi2.github.io').split(',').map(s => s.trim()).filter(Boolean), SECURE = process.env.INSECURE !== '1';
if (PASS.length < 10) { console.error('ADMIN_PASS manquant ou trop court (10 caractères au moins).'); process.exit(1); }
fs.mkdirSync(path.join(DATA, 'sauvegardes'), { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'suivi.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS players(pid TEXT PRIMARY KEY, name TEXT, char TEXT, country TEXT, lang TEXT, dev TEXT, os TEXT, br TEXT, src TEXT, inst INTEGER, first INTEGER, last INTEGER, done INTEGER DEFAULT 0, grade INTEGER DEFAULT 0, stars REAL DEFAULT 0, city TEXT, fps REAL, q TEXT);
CREATE TABLE IF NOT EXISTS sessions(sid TEXT PRIMARY KEY, pid TEXT, start INTEGER, last INTEGER, sec INTEGER DEFAULT 0, played INTEGER DEFAULT 0, country TEXT, dev TEXT, os TEXT, br TEXT, src TEXT, lang TEXT, city TEXT, fps REAL, q TEXT);
CREATE INDEX IF NOT EXISTS s_start ON sessions(start); CREATE INDEX IF NOT EXISTS s_last ON sessions(last); CREATE INDEX IF NOT EXISTS s_pid ON sessions(pid);
CREATE TABLE IF NOT EXISTS missions(u TEXT PRIMARY KEY, ts INTEGER, pid TEXT, sid TEXT, id TEXT, title TEXT, ok INTEGER);
CREATE INDEX IF NOT EXISTS m_ts ON missions(ts);
CREATE TABLE IF NOT EXISTS moods(u TEXT PRIMARY KEY, ts INTEGER, pid TEXT, id TEXT, title TEXT, m INTEGER, why TEXT);
CREATE TABLE IF NOT EXISTS reviews(u TEXT PRIMARY KEY, ts INTEGER, pid TEXT, name TEXT, country TEXT, dev TEXT, stars INTEGER, tags TEXT, txt TEXT, contact TEXT, sec INTEGER, seen INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS r_ts ON reviews(ts);`);
const q = {}, one = (s, ...a) => (q[s] ||= db.prepare(s)).get(...a), all = (s, ...a) => (q[s] ||= db.prepare(s)).all(...a), run = (s, ...a) => (q[s] ||= db.prepare(s)).run(...a);
let SECRET = one("SELECT v FROM meta WHERE k='secret'")?.v; if (!SECRET) { SECRET = randomBytes(32).toString('hex'); run("INSERT INTO meta VALUES('secret',?)", SECRET); }
const KEY = createHash('sha256').update(SECRET + PASS).digest(); // changer le mot de passe déconnecte tout le monde

// ---------- pays d'après le fuseau horaire de l'appareil (aucune localisation) ----------
const TZ = {}, A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
for (const a of A) for (const b of A) { try { const l = new Intl.Locale('und-' + a + b); for (const z of (l.getTimeZones ? l.getTimeZones() : l.timeZones) || []) TZ[z] ||= a + b; } catch { /* code inconnu */ } }
const country = z => TZ[z] || (() => { try { return TZ[new Intl.DateTimeFormat('fr', { timeZone: z }).resolvedOptions().timeZone] || ''; } catch { return ''; } })();

// ---------- nettoyage de ce qui arrive du jeu ----------
const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : ''), num = (v, a, b) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : a), ID = /^[A-Za-z0-9_-]{8,40}$/;
const DAY = 864e5;
function take(m) {
  const now = Date.now(), sid = m.s; if (!ID.test(sid || '') || !Array.isArray(m.ev)) return; const pid = ID.test(m.p || '') ? m.p : null;
  for (const e of m.ev.slice(0, 40)) {
    if (!e || typeof e !== 'object') continue; const ts = now - Math.round(num(e.ago, 0, 30 * DAY)), u = ID.test(e.u || '') ? e.u : null, title = str(e.title, 80), id = str(e.id, 40);
    if (e.k === 'forget') { if (pid) forget(pid); continue; }
    const s = one('SELECT * FROM sessions WHERE sid=?', sid);
    if (e.k === 'open' || e.k === 'start') {
      const c = country(str(e.tz, 60)), v = [c, str(e.dev, 12), str(e.os, 16), str(e.br, 20), str(e.src, 40), str(e.lang, 4)], play = e.k === 'start' ? 1 : 0;
      if (!s) run('INSERT INTO sessions(sid,pid,start,last,sec,played,country,dev,os,br,src,lang,city) VALUES(?,?,?,?,0,?,?,?,?,?,?,?,?)', sid, pid, ts, ts, play, ...v, str(e.city, 20));
      else run('UPDATE sessions SET pid=COALESCE(?,pid), last=MAX(last,?), played=MAX(played,?), city=? WHERE sid=?', pid, ts, play, str(e.city, 20), sid);
      if (pid) { run(`INSERT INTO players(pid,country,dev,os,br,src,lang,first,last) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(pid) DO UPDATE SET country=CASE WHEN excluded.country<>'' THEN excluded.country ELSE country END, dev=excluded.dev, os=excluded.os, br=excluded.br, lang=excluded.lang, last=MAX(last,excluded.last)`, pid, ...v, ts, ts); run('UPDATE players SET name=?, char=?, city=?, inst=? WHERE pid=?', str(e.name, 16), str(e.char, 16), str(e.city, 20), e.inst ? 1 : 0, pid); prog(pid, e); }
    } else if (!s) continue; // un évènement doit appartenir à une visite connue
    else if (e.k === 'beat') {
      run('UPDATE sessions SET last=MAX(last,?), sec=MAX(sec,?), city=?, fps=?, q=? WHERE sid=?', ts, Math.round(num(e.sec, 0, Math.min(DAY / 1000, (ts - s.start) / 1000 + 90))), str(e.city, 20), num(e.fps, 0, 240), str(e.q, 8), sid);
      if (pid) { run('UPDATE players SET last=MAX(last,?), name=?, city=?, fps=?, q=? WHERE pid=?', ts, str(e.name, 16), str(e.city, 20), num(e.fps, 0, 240), str(e.q, 8), pid); prog(pid, e); }
    } else if (e.k === 'mission' && u && id) run('INSERT OR IGNORE INTO missions VALUES(?,?,?,?,?,?,?)', u, ts, pid, sid, id, title, e.ok ? 1 : 0);
    else if (e.k === 'mood' && u && id) run('INSERT INTO moods VALUES(?,?,?,?,?,?,?) ON CONFLICT(u) DO UPDATE SET why=excluded.why', u, ts, pid, id, title, Math.round(num(e.m, 1, 3)), str(e.why, 60));
    else if (e.k === 'review' && u) run('INSERT OR IGNORE INTO reviews VALUES(?,?,?,?,?,?,?,?,?,?,?,0)', u, ts, pid, str(e.name, 16), s.country, s.dev, Math.round(num(e.stars, 1, 5)), JSON.stringify((Array.isArray(e.tags) ? e.tags : []).slice(0, 14).map(t => str(t, 40)).filter(Boolean)), str(e.txt, 1000), str(e.contact, 80), Math.round(num(e.sec, 0, 1e8)));
  }
}
const prog = (pid, e) => run('UPDATE players SET done=MAX(done,?), grade=?, stars=? WHERE pid=?', Math.round(num(e.done, 0, 999)), Math.round(num(e.grade, 0, 9)), num(e.lum, 0, 5), pid);
function forget(pid) { db.exec('BEGIN'); try { for (const t of ['players', 'missions', 'moods', 'reviews']) run(`DELETE FROM ${t} WHERE pid=?`, pid); run('UPDATE sessions SET pid=NULL WHERE pid=?', pid); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } }

// ---------- chiffres du tableau de bord ----------
const WHO = "COALESCE(pid,'a'||sid)", r1 = v => (v === null || v === undefined ? null : Math.round(v * 10) / 10);
function period(a, b) {
  const s = one(`SELECT COUNT(*) visits, COALESCE(SUM(played),0) plays, COUNT(DISTINCT CASE WHEN played=1 THEN ${WHO} END) people, COUNT(DISTINCT CASE WHEN played=1 THEN pid END) named, COALESCE(SUM(sec),0) sec FROM sessions WHERE start>=? AND start<?`, a, b);
  const r = one('SELECT COUNT(*) n, AVG(stars) avg, SUM(stars>=4) good FROM reviews WHERE ts>=? AND ts<?', a, b), m = one('SELECT COUNT(*) n, SUM(m=3) love, SUM(m=2) ok, SUM(m=1) bad FROM moods WHERE ts>=? AND ts<?', a, b);
  return { ...s, news: one('SELECT COUNT(*) n FROM players WHERE first>=? AND first<?', a, b).n, avgSec: s.people ? s.sec / s.people : 0, reviews: r.n, avg: r1(r.avg), good: r.n ? r.good / r.n : null, moods: m };
}
function stats(d) {
  const now = Date.now(), today = Math.floor(now / DAY) * DAY, first = one('SELECT MIN(start) t FROM sessions').t || now, days = d || Math.max(1, Math.min(730, Math.floor((today - Math.floor(first / DAY) * DAY) / DAY) + 1)), a = today - (days - 1) * DAY, end = now + DAY;
  const by = (col, n = 12) => all(`SELECT ${col} k, COUNT(DISTINCT ${WHO}) n, SUM(sec) sec FROM sessions WHERE start>=? AND played=1 GROUP BY ${col} ORDER BY n DESC, sec DESC LIMIT ${n}`, a);
  const line = {}; for (const r of all(`SELECT start/${DAY} j, COUNT(DISTINCT ${WHO}) n, SUM(sec) sec FROM sessions WHERE start>=? AND played=1 GROUP BY j`, a)) line[r.j] = r;
  const step = days > 120 ? 7 : 1, daily = []; for (let t = a; t <= today; t += DAY) daily.push({ t, n: line[t / DAY]?.n || 0, sec: line[t / DAY]?.sec || 0 });
  const back = one(`SELECT COUNT(*) n, SUM(k>1) b FROM (SELECT COUNT(DISTINCT s.start/${DAY}) k FROM sessions s JOIN players p USING(pid) WHERE s.played=1 AND p.first<? AND p.first>=? GROUP BY pid)`, today, a);
  return {
    now, days, step, cur: period(a, end), prev: d ? period(a - days * DAY, a) : null, today: period(today, end), all: { players: one('SELECT COUNT(*) n FROM players').n, people: one(`SELECT COUNT(DISTINCT ${WHO}) n FROM sessions WHERE played=1`).n, reviews: one('SELECT COUNT(*) n FROM reviews').n, avg: r1(one('SELECT AVG(stars) v FROM reviews').v), unseen: one('SELECT COUNT(*) n FROM reviews WHERE seen=0').n },
    online: all('SELECT p.name, s.country, s.dev, s.city, s.sec FROM sessions s LEFT JOIN players p USING(pid) WHERE s.last>? AND s.played=1 ORDER BY s.start DESC LIMIT 50', now - 15e4), daily, back,
    dist: [5, 4, 3, 2, 1].map(k => ({ k, n: one('SELECT COUNT(*) n FROM reviews WHERE stars=? AND ts>=?', k, a).n })), tags: tags(a),
    countries: by('country', 30), devices: by('dev'), sources: by('src'), os: by('os'), slow: one('SELECT COUNT(*) n, SUM(fps<24) k FROM sessions WHERE start>=? AND fps>0', a),
    missions: all('SELECT m.id, MAX(m.title) title, COUNT(*) n, SUM(ok) ok, (SELECT AVG(m) FROM moods o WHERE o.id=m.id AND o.ts>=?) mood, (SELECT COUNT(*) FROM moods o WHERE o.id=m.id AND o.ts>=?) votes FROM missions m WHERE ts>=? GROUP BY m.id ORDER BY n DESC LIMIT 40', a, a, a),
  };
}
function tags(a) { const c = {}; for (const r of all('SELECT stars, tags FROM reviews WHERE ts>=?', a)) for (const t of JSON.parse(r.tags || '[]')) { const up = r.stars >= 4 && t[0] !== '+', k = up + t; c[k] ||= { k: t.replace(/^\+/, ''), n: 0, up }; c[k].n++; } return Object.values(c).sort((x, y) => y.n - x.n).slice(0, 20); }
const SORT = { last: 'p.last DESC', first: 'p.first DESC', sec: 'sec DESC', done: 'p.done DESC' }, like = v => `%${str(v, 40).replace(/[\\%_]/g, '\\$&')}%`;
const players = (s, by, off, n = 50) => all(`SELECT p.*, COALESCE(SUM(s.sec),0) sec, COUNT(CASE WHEN s.played=1 THEN 1 END) plays, (SELECT stars FROM reviews r WHERE r.pid=p.pid ORDER BY ts DESC LIMIT 1) note FROM players p LEFT JOIN sessions s USING(pid) WHERE p.name LIKE ? ESCAPE '\\' GROUP BY p.pid ORDER BY ${SORT[by] || SORT.last} LIMIT ? OFFSET ?`, like(s), n, off);
const reviews = (f, off, n = 30) => all(`SELECT * FROM reviews WHERE ${f === 'new' ? 'seen=0' : f === 'bad' ? 'stars<=3' : f === 'good' ? 'stars>=4' : '1'} ORDER BY ts DESC LIMIT ? OFFSET ?`, n, off).map(r => ({ ...r, tags: JSON.parse(r.tags || '[]').map(t => (t[0] === '+' ? 'Souhait : ' + t.slice(1) : t)) })) // « + » marque un souhait;
const cell = v => { let t = String(v ?? ''); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; }, date = t => new Date(t).toISOString().slice(0, 16).replace('T', ' ');
const csv = rows => '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n');

// ---------- entretien : sauvegarde du jour, 7 gardées ; joueurs absents depuis 2 ans effacés ----------
function upkeep() {
  const f = path.join(DATA, 'sauvegardes', `${new Date().toISOString().slice(0, 10)}.db`); if (fs.existsSync(f)) return;
  try { db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`); const l = fs.readdirSync(path.dirname(f)).filter(n => n.endsWith('.db')).sort(); for (const n of l.slice(0, -7)) fs.unlinkSync(path.join(path.dirname(f), n)); for (const p of all('SELECT pid FROM players WHERE last<?', Date.now() - 730 * DAY)) forget(p.pid); } catch (e) { console.error('sauvegarde', e.message); }
}
upkeep(); setInterval(upkeep, 36e5).unref();

// ---------- serveur ----------
const hits = new Map(); setInterval(() => hits.clear(), 6e4).unref(); const fails = new Map(); setInterval(() => fails.clear(), 9e5).unref();
const over = (map, k, max) => { const n = (map.get(k) || 0) + 1; map.set(k, n); return n > max; };
const ipOf = r => (r.headers['x-forwarded-for'] || '').split(',').pop().trim() || r.socket.remoteAddress; // en mémoire seulement, contre les abus
const same = (a, b) => { const h = v => createHash('sha256').update(String(v)).digest(); return timingSafeEqual(h(a), h(b)); }, sign = t => createHmac('sha256', KEY).update(t).digest('hex');
const logged = r => { const c = /(?:^|; )zs=(\d+)\.([0-9a-f]{64})/.exec(r.headers.cookie || ''); return !!c && +c[1] > Date.now() && same(c[2], sign(c[1])); };
const PAGE = fs.readFileSync(path.join(HERE, 'tableau.html'), 'utf8'), sha = re => [...PAGE.matchAll(re)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
const CSP = `default-src 'none'; connect-src 'self'; img-src 'self' data:; script-src ${sha(/<script>([\s\S]*?)<\/script>/g)}; style-src ${sha(/<style>([\s\S]*?)<\/style>/g)}; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
const read = (r, max) => new Promise((ok, ko) => { let n = 0; const b = []; r.on('data', c => { n += c.length; if (n > max) { ko(new Error('trop gros')); r.destroy(); } else b.push(c); }); r.on('end', () => ok(Buffer.concat(b).toString('utf8'))); r.on('error', ko); });
http.createServer(async (r, a) => {
  const u = new URL(r.url, 'http://x'), p = u.pathname, ip = ipOf(r), g = k => u.searchParams.get(k) || '';
  const send = (c, body = '', type = 'application/json; charset=utf-8', h = {}) => { a.writeHead(c, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', ...h }); a.end(typeof body === 'string' ? body : JSON.stringify(body)); };
  try {
    if (p === '/sante') return send(200, { ok: true });
    if (p === '/e') { // depuis le jeu
      const o = r.headers.origin || ''; if (!ORIGINS.includes(o)) return send(403); const cors = { 'access-control-allow-origin': o, vary: 'origin' };
      if (r.method === 'OPTIONS') return send(204, '', 'text/plain', { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' });
      if (r.method !== 'POST') return send(405, '', 'text/plain', cors); if (over(hits, ip, 900)) return send(429, '', 'text/plain', cors);
      let m; try { m = JSON.parse(await read(r, 48e3)); } catch { return send(400, '', 'text/plain', cors); } if (m && typeof m === 'object') take(m); return send(204, '', 'text/plain', cors);
    }
    if (p === '/' && r.method === 'GET') return send(200, PAGE, 'text/html; charset=utf-8', { 'content-security-policy': CSP, 'x-frame-options': 'DENY' });
    if (r.method === 'POST' && r.headers['x-suivi'] !== '1') return send(403); // refuse les formulaires venus d'un autre site
    const cookie = (v, s) => ({ 'set-cookie': `zs=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${s}${SECURE ? '; Secure' : ''}` });
    if (p === '/entrer' && r.method === 'POST') { if ((fails.get(ip) || 0) >= 8) return send(429, { e: 'Trop d’essais. Réessaie dans 15 minutes.' }); const { pass } = JSON.parse(await read(r, 2e3)); if (!same(pass, PASS)) { over(fails, ip, 0); return send(401, { e: 'Mot de passe incorrect.' }); } const t = String(Date.now() + 30 * DAY); return send(200, { ok: 1 }, undefined, cookie(`${t}.${sign(t)}`, 30 * 86400)); }
    if (p === '/sortir' && r.method === 'POST') return send(200, { ok: 1 }, undefined, cookie('', 0));
    if (p.startsWith('/api/')) {
      if (!logged(r)) return send(401, { e: 'Connexion nécessaire.' });
      if (p === '/api/chiffres') return send(200, stats(Math.round(num(g('d'), 0, 365))));
      if (p === '/api/joueurs') return send(200, players(g('s'), g('tri'), Math.round(num(g('off'), 0, 1e6))));
      if (p === '/api/avis') return send(200, reviews(g('f'), Math.round(num(g('off'), 0, 1e6))));
      if (p === '/api/joueurs.csv') return send(200, csv([['Prénom', 'Pays', 'Appareil', 'Système', 'Navigateur', 'Venu de', 'Première visite', 'Dernière visite', 'Parties', 'Minutes jouées', 'Missions', 'Grade', 'Étoiles données'], ...players('', 'last', 0, 1e5).map(x => [x.name, x.country, x.dev, x.os, x.br, x.src, date(x.first), date(x.last), x.plays, Math.round(x.sec / 60), x.done, x.grade, x.note])]), 'text/csv; charset=utf-8', { 'content-disposition': 'attachment; filename="joueurs-zion-city.csv"' });
      if (p === '/api/avis.csv') return send(200, csv([['Date', 'Étoiles', 'Prénom', 'Pays', 'Choix', 'Message', 'Contact', 'Minutes jouées'], ...reviews('', 0, 1e5).map(x => [date(x.ts), x.stars, x.name, x.country, x.tags.join(', '), x.txt, x.contact, Math.round(x.sec / 60)])]), 'text/csv; charset=utf-8', { 'content-disposition': 'attachment; filename="avis-zion-city.csv"' });
      if (r.method === 'POST') { const b = JSON.parse(await read(r, 2e3)); if (p === '/api/lu') run('UPDATE reviews SET seen=? WHERE u=?', b.seen ? 1 : 0, String(b.u)); else if (p === '/api/effacer-avis') run('DELETE FROM reviews WHERE u=?', String(b.u)); else if (p === '/api/effacer-joueur') forget(String(b.pid)); else return send(404); return send(200, { ok: 1 }); }
    }
    return send(404, { e: 'Introuvable' });
  } catch (e) { console.error(p, e.message); if (!a.headersSent) send(500, { e: 'Erreur' }); }
}).listen(PORT, () => console.log('suivi prêt sur le port', PORT));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { db.close(); process.exit(0); });
