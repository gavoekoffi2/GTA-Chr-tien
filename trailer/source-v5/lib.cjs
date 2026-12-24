// Outils de test : serveur statique + Chromium + état de départ
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const ROOT = process.env.ROOT || require('path').join(__dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.bin': 'application/octet-stream' };
exports.serve = () => new Promise(r => { const s = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); const p = f.endsWith('/') ? f + 'index.html' : f; fs.readFile(p, (e, d) => { if (e) { a.writeHead(404); a.end(); } else { a.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(d); } }); }); s.listen(0, () => r(s)); });
exports.open = async (o = {}) => {
  const { w = 1280, h = 720, q = 'medium', city = 'lome', state = {}, touch = false, init, dpr = 1, url = '' } = o;
  const s = await exports.serve(), port = s.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch }); const p = await ctx.newPage(); p.setDefaultTimeout(240000);
  const errs = []; p.on('pageerror', e => { errs.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')); console.log('PAGEERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')); }); p.on('console', m => { if (m.type() === 'error') { console.log('CONSOLE', m.text().slice(0, 300)); errs.push(m.text()); } });
  if (o.fresh !== true) await p.addInitScript(([st]) => { if (sessionStorage.__set) return; sessionStorage.__set = 1; const base = { v: 2, lang: 'fr', char: 'kofi', name: 'Kofi', top: 0, bottom: 0, city: 'lome', mode: 'walk', started: true, money: 25000, stats: { faith: 40, love: 40, wisdom: 40 }, energy: 90, owned: { moto: true, car: false, helmet: true }, fuel: { moto: 4, car: 20 }, wardrobe: { t: [0], b: [0] }, settings: { quality: 'auto', sound: true, music: 'off' } }; localStorage.setItem('lumiere-dans-la-ville-v1', JSON.stringify(Object.assign(base, st))); }, [Object.assign({ city }, state)]);
  if (init) await p.addInitScript(init);
  await p.goto(`http://localhost:${port}/index.html?q=${q}${url}`); await p.waitForFunction('window.READY===true', null, { timeout: 240000 });
  return { b, p, s, errs, close: async () => { await b.close(); s.close(); } };
};
exports.play = async p => { await p.click('#btn-continue'); await p.waitForFunction("G.state==='play'"); };
