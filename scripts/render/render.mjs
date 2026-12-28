/**
 * Renders the prize podium, its chips and the boita used on the site with a small WebGL path tracer (local Chrome, GPU).
 * node scripts/render/render.mjs <podium|chips|boat> <width> <seconds> <output folder>   then   python scripts/render/finish.py
 */
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
const [scene, w, secs, out] = process.argv.slice(2); const dir = import.meta.dirname;
const VIEW = { podium: [-3.34, 0, 3.34, 4.7], chips: [-3.34, 0, 3.34, 4.7], boat: [-1.55, -0.03, 1.55, 1.95] }[scene];
const W = +w, H = Math.round((W * (VIEW[3] - VIEW[1])) / (VIEW[2] - VIEW[0]));
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(fs.existsSync);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'render-')); let child;
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST') { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => {
    if (u.pathname === '/log') console.log(Buffer.concat(b).toString());
    if (u.pathname === '/out') { fs.writeFileSync(path.join(out, scene + '.f32'), Buffer.concat(b)); fs.writeFileSync(path.join(out, scene + '.json'), JSON.stringify({ W, H })); }
    r.end(); if (u.pathname === '/quit') { child.kill(); server.close(); server.closeAllConnections(); setTimeout(() => { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); process.exit(0); }, 800); } }); return; }
  const f = path.join(dir, u.pathname === '/' ? 'index.html' : path.basename(u.pathname));
  if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', f.endsWith('html') ? 'text/html' : 'text/plain'); r.end(fs.readFileSync(f));
}).listen(0, '127.0.0.1', () => {
  child = spawn(chrome, ['--headless=new', '--force_high_performance_gpu', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--user-data-dir=' + profile,
    `http://127.0.0.1:${server.address().port}/?scene=${scene}&w=${W}&h=${H}&spp=4000&secs=${secs}&view=${VIEW}`], { stdio: 'ignore' });
});
setTimeout(() => { console.log('timeout'); child?.kill(); process.exit(1); }, (+secs + 45) * 1000);
