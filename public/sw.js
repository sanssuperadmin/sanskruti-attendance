// Minimal service worker: makes the app installable and keeps the screens loading on a weak connection.
// It never caches /api/ calls, so attendance data is always live and never stale or shared between users.
const V = 'sk-shell-v10-react';
const SHELL = ['/', '/react-assets/main.js', '/react-assets/index.css', '/css/tokens.css', '/css/layout.css', '/css/components.css', '/css/pages-operations.css', '/css/pages-admin.css', '/css/pages-reports.css', '/css/modern.css', '/css/react-migration.css', '/assets/logo.svg', '/assets/attendance-hero.png', '/manifest.webmanifest'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; // network only
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(V).then((c) => c.put(r, copy)); } return res; }).catch(() => caches.match(r).then((m) => m || caches.match('/'))));
});
