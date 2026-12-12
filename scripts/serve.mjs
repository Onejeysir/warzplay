// Petit serveur local (aucune dépendance) : npm run serve  puis http://localhost:8080
// Il exécute aussi POST /api/order (commande par e-mail) avec les variables de .env.local ou de l'environnement (voir README).
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { handleOrder } = await import('../server/order-handler.js');
try { // .env.local : lignes CLE=valeur (jamais envoyé sur GitHub : voir .gitignore)
  for (const l of readFileSync(join(root, '.env.local'), 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); }
} catch { /* pas de .env.local : le serveur répondra « non configuré » */ }
const port = Number(process.env.PORT) || 8080;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };
createServer(async (req, res) => {
  if (new URL(req.url, 'http://x').pathname === '/api/order') {
    let raw = ''; for await (const c of req) { raw += c; if (raw.length > 40000) break; }
    let body = raw; try { body = JSON.parse(raw); } catch { /* le gestionnaire répondra « json » */ }
    const { status, json } = await handleOrder({ method: req.method, headers: req.headers, body, ip: req.socket.remoteAddress });
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(json)); return;
  }
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  let f = normalize(join(root, p));
  if (!f.startsWith(root) || f.includes('node_modules') || /[\\/](src|server)[\\/]/.test(f) || /[\\/]\.env/.test(f)) { res.writeHead(403).end('403'); return; }
  if (!existsSync(f) && existsSync(`${f}.html`)) f = `${f}.html`; // adresses propres : /jeux -> jeux.html
  if (!existsSync(f) || !statSync(f).isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Page introuvable'); return; }
  res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }).end(readFileSync(f));
}).listen(port, () => console.log(`PIXEL PLAY : http://localhost:${port}`));
