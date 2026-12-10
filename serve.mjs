// Runs the website on your own computer: `npm run dev`, then open http://localhost:8080
// It rebuilds by itself whenever you change something in content/, media/ or assets/. Press Ctrl+C to stop.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PORT = Number(process.env.PORT) || 8080;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

let building = false, again = false;
function build() {
  if (building) { again = true; return; }
  building = true;
  console.log('Building…');
  spawn(process.execPath, ['build.mjs'], { stdio: 'inherit' }).on('close', () => {
    building = false;
    if (again) { again = false; build(); } else console.log(`Ready: http://localhost:${PORT}`);
  });
}

let timer;
for (const dir of ['content', 'media', 'assets']) fs.watch(dir, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(build, 600); });

const wait = `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="2"><body style="background:#1a1716;color:#efe8de;font:1.1rem system-ui;text-align:center;padding:20vh 1rem"><p>Building the website… this page reloads by itself.</p><p style="opacity:.6;font-size:.9rem">First build takes a minute (photos are being resized). If it stays here, look at the terminal for an error.</p>`;
http.createServer((req, res) => {
  if (building || !fs.existsSync('dist/index.html')) { res.writeHead(503, { 'Content-Type': types['.html'], 'Retry-After': '2' }); return res.end(wait); }
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = path.join('dist', path.normalize(url).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith('dist')) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404, { 'Content-Type': types['.html'] }); return res.end(fs.existsSync('dist/404.html') ? fs.readFileSync('dist/404.html') : 'Not found'); }
  res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Local server on http://localhost:${PORT}`));

build();
