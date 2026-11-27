// Local preview: real Worker + in-memory D1 shim + static files. Run: node --import ./tests/sql-loader.mjs tests/devserver.mjs
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { makeD1 } from './d1-shim.mjs';
import worker from '../src/worker.js';
import { split } from '../src/lib/initdb.js';
const PORT = Number(process.env.PORT || 8787);
const DB = makeD1();
for (const f of ['db/schema.sql', 'db/seed.sql']) for (const s of split(readFileSync(f, 'utf8'))) { try { DB.raw.exec(s); } catch (e) { console.log('seed skip:', e.message.slice(0, 60)); } }
const env = { DB, JWT_SECRET: 'x'.repeat(40), SUPER_ADMIN_EMAIL: 'owner@example.com', SUPER_ADMIN_USERNAME: 'admin', SUPER_ADMIN_PASSWORD: 'Test@12345',
  ASSETS: { fetch: async (req) => { let p = new URL(req.url).pathname; const built = existsSync(join('dist', 'index.html')); const root = resolve(built ? 'dist' : 'public');
    if (p === '/') p = built ? '/index.html' : '/legacy-index.html';
    const f = resolve(root, p.slice(1)); if (f !== root && !f.startsWith(root + sep)) return new Response('nf', { status: 404 });
    if (!existsSync(f)) return new Response('nf', { status: 404 }); const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
    return new Response(readFileSync(f), { headers: { 'content-type': T[extname(f)] || 'application/octet-stream' } }); } } };
// Local preview only (never deployed): the real CSP from public/_headers, and a SQL hook so browser tests can create rows no screen can (e.g. a Google access request).
const CSP = (readFileSync('public/_headers', 'utf8').match(/Content-Security-Policy:\s*(.+)/) || [])[1];
http.createServer(async (rq, rs) => { const chunks = []; for await (const c of rq) chunks.push(c);
  if (rq.url === '/__test/sql' && rq.method === 'POST') { try { const { sql, params = [] } = JSON.parse(Buffer.concat(chunks).toString()); DB.raw.prepare(sql).run(...params); rs.writeHead(200); rs.end('ok'); } catch (e) { rs.writeHead(400); rs.end(e.message); } return; }
  const r = await worker.fetch(new Request(`http://localhost:${PORT}` + rq.url, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : Buffer.concat(chunks) }), env);
  rs.writeHead(r.status, { ...Object.fromEntries(r.headers), ...(CSP && !rq.url.startsWith('/api/') ? { 'content-security-policy': CSP } : {}) }); rs.end(Buffer.from(await r.arrayBuffer())); }).listen(PORT, () => console.log(`ready on ${PORT}`));
