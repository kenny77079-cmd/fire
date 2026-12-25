/* 平安火：斷網也能玩。離線檔放在 IndexedDB（pah_off），不放 Cache Storage，因為同一個網址底下別的遊戲會把 Cache 清掉 */
const VER = '1.3.0', FILES = ['index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const open = () => new Promise((ok, no) => { const r = indexedDB.open('pah_off', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await open(); try { return await new Promise((ok, no) => { const t = d.transaction('f', mode), q = f(t.objectStore('f')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
self.addEventListener('install', e => e.waitUntil((async () => {
  const L = await Promise.all(FILES.map(async n => { const r = await fetch(n + '?v=' + VER, { cache: 'reload' }); if (!r.ok) throw Error(n + ' ' + r.status); return [n, { type: r.headers.get('content-type') || '', buf: await r.arrayBuffer() }]; }));
  await tx('readwrite', s => { for (const [n, v] of L) s.put(v, VER + '/' + n); });
})())); // 不自動換：等玩家按「更新」。沒按的話，遊戲全部關掉再開也會換
self.addEventListener('message', e => { if (e.data === 'ver' && e.ports[0]) e.ports[0].postMessage(VER); if (e.data === 'go') e.waitUntil(self.skipWaiting()); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  await tx('readwrite', s => { const q = s.openKeyCursor(); q.onsuccess = () => { const c = q.result; if (c) { if (!String(c.key).startsWith(VER + '/')) s.delete(c.key); c.continue(); } }; }); await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), base = new URL('./', self.location).pathname; if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(base)) return;
  const n = u.pathname.slice(base.length) || 'index.html'; if (!FILES.includes(n)) return;
  e.respondWith((async () => { try { const v = await tx('readonly', s => s.get(VER + '/' + n)); if (v) return new Response(v.buf, { headers: { 'content-type': v.type } }); } catch (x) {} return fetch(e.request); })());
});
