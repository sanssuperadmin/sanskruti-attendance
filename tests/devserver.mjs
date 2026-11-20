// Local preview: real Worker + in-memory D1 shim + static files. Run: node --import ./tests/sql-loader.mjs tests/devserver.mjs
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { makeD1 } from './d1-shim.mjs';
import worker from '../src/worker.js';
import { split } from '../src/lib/initdb.js';
const DB = makeD1();
for (const f of ['db/schema.sql', 'db/seed.sql']) for (const s of split(readFileSync(f, 'utf8'))) { try { DB.raw.exec(s); } catch (e) { console.log('seed skip:', e.message.slice(0, 60)); } }
const env = { DB, JWT_SECRET: 'x'.repeat(40), SUPER_ADMIN_EMAIL: 'owner@example.com', SUPER_ADMIN_USERNAME: 'admin', SUPER_ADMIN_PASSWORD: 'Test@12345',
  ASSETS: { fetch: async (req) => { let p = new URL(req.url).pathname; if (p === '/') p = '/index.html'; const f = join('public', p);
    if (!existsSync(f)) return new Response('nf', { status: 404 }); const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
    return new Response(readFileSync(f), { headers: { 'content-type': T[extname(f)] || 'application/octet-stream' } }); } } };
http.createServer(async (rq, rs) => { const chunks = []; for await (const c of rq) chunks.push(c);
  const r = await worker.fetch(new Request('http://localhost:8787' + rq.url, { method: rq.method, headers: rq.headers, body: ['GET', 'HEAD'].includes(rq.method) ? undefined : Buffer.concat(chunks) }), env);
  rs.writeHead(r.status, Object.fromEntries(r.headers)); rs.end(Buffer.from(await r.arrayBuffer())); }).listen(8787, () => console.log('ready'));
