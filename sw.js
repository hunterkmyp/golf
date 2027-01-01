// 오프라인 실행(PWA): 인터넷이 되면 늘 새 파일을 받고, 안 되면 저장해 둔 파일로 엽니다.
//   게임을 고칠 때 이 파일은 안 고쳐도 됩니다 (새 파일은 열 때 저절로 저장). 파일 이름을 바꾸거나 더했을 때만 LIST 를 고치면 됩니다.
//   같은 주소를 쓰는 다른 게임의 저장본은 건드리지 않습니다 (이름이 PRE 로 시작하는 것만 다룸).
"use strict";
const PRE = "golf-pwa-", C = PRE + "1", ROOT = self.registration.scope, WAIT = 5000;
const SKIP = [];   // 다루지 않는 하위 주소
const EXT = [];     // 함께 저장할 바깥 파일 (주소에 판 번호가 있어 내용이 안 바뀌는 것만)
const LIST = ["icon-192.png","icon-512.png","manifest.webmanifest","pwa.js","css/style.css","js/battle.js","js/book.js","js/char_bada.js","js/char_byeol.js","js/char_dan.js","js/char_garam.js","js/char_haneul.js","js/char_iseul.js","js/char_noeul.js","js/char_sol.js","js/core.js","js/fx.js","js/game.js","js/goals.js","js/golfer.js","js/net.js","js/rank.js","js/rival.js","js/sound.js","js/vrmgolfer.js","js/world.js","vendor/firestore.js","vendor/inflate.js","vendor/three.js","vendor/vrm.js"];
const own = (u) => u.startsWith(ROOT) && !SKIP.some((s) => u.startsWith(ROOT + s));
const bare = (u) => u.split(/[?#]/)[0];
// 저장: 같은 파일의 옛 판(?v= 만 다른 것)은 지우고 하나만 둠
async function put(req, res) {
  if (res.status !== 200 || res.redirected) return;
  try { const c = await caches.open(C), u = bare(typeof req === "string" ? req : req.url); await c.put(u, res); } catch (e) { /* 저장 공간이 모자라면 그냥 넘어감 */ }
}
const saved = async (u) => (await caches.open(C)).match(bare(u));
// 소리 · 영상은 조각으로 달라고 할 때가 있어 저장본을 잘라서 돌려줌
async function piece(req, res) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || ""); if (!m || (!m[1] && !m[2])) return res;
  const b = await res.blob(), n = b.size, a = m[1] ? +m[1] : Math.max(0, n - +m[2]), z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (a >= n) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + n } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { "Content-Type": res.headers.get("Content-Type") || "", "Content-Range": `bytes ${a}-${z}/${n}`, "Content-Length": String(z - a + 1), "Accept-Ranges": "bytes" } });
}
self.addEventListener("install", (e) => e.waitUntil((async () => { const r = await fetch(ROOT, { cache: "no-cache" }); if (!r.ok) throw new Error("첫 화면을 받지 못함"); await put(ROOT, r); await self.skipWaiting(); })()));
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== C) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener("fetch", (e) => {
  const q = e.request, u = q.url; if (q.method !== "GET") return;
  if (EXT.includes(u)) return e.respondWith(saved(u).then((h) => h || fetch(q).then((r) => { if (r.type !== "opaque") e.waitUntil(put(u, r.clone())); return r; })));
  if (!own(u)) return;
  e.respondWith((async () => {
    const range = q.headers.has("range"), key = bare(u) === ROOT + "index.html" ? ROOT : u;
    const net = fetch(range ? q : new Request(q.mode === "navigate" ? u : q, { cache: "no-cache" })).then((r) => { if (r.ok && !range) e.waitUntil(put(key, r.clone())); return r; });
    net.catch(() => {});
    const h = await saved(key); if (!h) return net;
    // 저장본이 있으면: 인터넷이 끊겼거나 5초 넘게 답이 없을 때 저장본을 씀
    const late = new Promise((ok) => setTimeout(ok, WAIT, null)), r = await Promise.race([net.catch(() => null), late]);
    return r && r.status < 500 ? r : range ? piece(q, h) : h;
  })());
});
// 나머지 파일을 뒤에서 하나씩 저장. 새 판이 올라왔으면(첫 화면의 고친 시각이 바뀜) 모두 다시 확인하고, 아니면 빠진 것만 받음
let busy = null;
async function fill(tell) {
  const c = await caches.open(C), head = await fetch(ROOT, { cache: "no-cache" }); if (!head.ok) return;
  const ver = head.headers.get("last-modified") || head.headers.get("etag") || "", old = await c.match(ROOT + "__ver"), was = old ? await old.text() : "", all = !ver || was !== ver;
  await put(ROOT, head); let n = 0, bad = 0; const jobs = [...LIST.map((f) => ROOT + f), ...EXT];
  const work = async () => { for (let f; (f = jobs.shift()); ) { const have = await c.match(f); if (!have || (all && f.startsWith(ROOT))) try { const r = await fetch(f, { cache: "no-cache" }); if (r.ok) await c.put(f, r); else if (r.status === 404) await c.delete(f); else bad++; } catch (e) { bad++; } n++; tell({ pwa: "fill", n, all: LIST.length + EXT.length, bad }); } };
  await Promise.all([work(), work(), work()]);
  if (!bad) await c.put(ROOT + "__ver", new Response(ver)); tell({ pwa: "done", bad });
}
self.addEventListener("message", (e) => { if (!e.data || e.data.pwa !== "fill") return; const s = e.source, tell = (m) => { try { s && s.postMessage(m); } catch (x) { /* 창이 닫힘 */ } }; if (!busy) busy = fill(tell).catch(() => tell({ pwa: "done", bad: 1 })).then(() => { busy = null; }); e.waitUntil(busy); });
