// Test helper: lets Node import .sql files as text (Wrangler does this in production).
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
import { readFileSync } from 'node:fs';
export async function load(url, ctx, next) { if (url.endsWith('.sql')) return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(readFileSync(new URL(url), 'utf8')) }; return next(url, ctx); }`));
