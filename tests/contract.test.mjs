// Contract check: every api('/...') call in public/js must hit a route that exists in src/routes,
// and every permission named in main.js NAV or a route must be a known right.
import fs from 'node:fs'; import path from 'node:path';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
let fails = 0; const bad = (m) => { fails++; console.log('  FAIL', m); };

// 1. server route table
const routes = [];
for (const f of walk('src/routes')) {
  for (const m of fs.readFileSync(f, 'utf8').matchAll(/'(GET|POST|PUT|PATCH|DELETE) (\/api[^']*)'\s*:\s*\[\s*(\[[^\]]*\]|'[^']*'|null)/g)) routes.push({ method: m[1], path: m[2], perm: m[3], file: f });
}
const toRe = (p) => new RegExp('^' + p.replace(/:\w+/g, '[^/]+') + '$');
console.log('routes found:', routes.length);

// 2. known rights from rbac.js
const rbac = fs.readFileSync('src/lib/rbac.js', 'utf8');
const known = new Set([...(fs.readFileSync('HANDOFF/01-PROJECT-CONTEXT.md', 'utf8').match(/Keys: ([^\n]+)\./)?.[1] || '').split(/,\s*/).map((s) => s.trim())]);
for (const k of known) if (!rbac.includes(k)) bad('right in docs but not in rbac.js: ' + k);
for (const r of routes) for (const p of r.perm.match(/[a-z]+\.[a-z]+/g) || []) if (!known.has(p)) bad(`route ${r.method} ${r.path} uses unknown right ${p}`);

// 3. frontend api() calls
let calls = 0;
for (const f of walk('public/js').filter((x) => x.endsWith('.js'))) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\bapi\(\s*(`[^`]*`|'[^']*'|"[^"]*")\s*(?:,\s*(['"`])(GET|POST|PUT|PATCH|DELETE)\2)?/g)) {
    calls++;
    let p = m[1].slice(1, -1).replace(/\$\{[^}]*\}/g, '\u0000').split('?')[0];
    const method = m[3] || 'GET';
    if (p.endsWith('/')) p += '\u0000'; // 'path/' + id
    const full = '/api' + p;
    // a call segment that is dynamic (\u0000) matches any route segment (param or literal)
    const callRe = new RegExp('^' + full.split('/').map((seg) => seg.includes('\u0000') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('/') + '$');
    const hit = routes.filter((r) => callRe.test(r.path.replace(/:\w+/g, 'x')));
    if (!hit.length) { bad(`${f}: api('${m[1].slice(1, -1)}') matches no server route`); continue; }
    // method check is lenient when method is passed in a variable
    if (m[3] && !hit.some((r) => r.method === method)) bad(`${f}: ${method} ${p} not served (server has ${hit.map((h) => h.method).join('/')})`);
  }
}
console.log('frontend api() calls checked:', calls);

// 4. NAV permissions in main.js
const main = fs.readFileSync('public/js/main.js', 'utf8');
for (const m of main.matchAll(/perms:\s*\[([^\]]*)\]/g)) for (const p of m[1].match(/[a-z]+\.[a-z]+/g) || []) if (!known.has(p)) bad('NAV uses unknown right ' + p);

// 5. every NAV page file exists
for (const m of main.matchAll(/\bk:\s*'([a-z-]+)'/g)) if (!fs.existsSync(`public/js/pages/${m[1]}.js`) && !['staff-profile'].includes(m[1])) console.log('  note: NAV key without same-named page file:', m[1]);

console.log(fails ? `\n${fails} contract problems` : '\ncontract OK ✅'); process.exit(fails ? 1 : 0);
