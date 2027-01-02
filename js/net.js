/* net.js — 실시간 대결 통신(Firebase Firestore). 접속자 · 방 · 방 안 사람의 상태만 주고받음
   바뀐 문서만 받아 오므로 사용량이 적음. 라이브러리(vendor/firestore.js)는 온라인일 때만 불러옴 */
(function () {
'use strict';
/* 익명 로그인 스위치: Firebase 웹 API 키(공개해도 되는 식별값)를 넣으면 켜짐. 켤 때는 콘솔에서 익명 로그인을 켜고 firestore.secure.rules 를 함께 게시할 것 */
const KEY = window.GOLF_KEY || 'AIzaSyDrkoLozF42lMmRNPITQP7bchDflhGurMM';
const HB_ON = 40e3, HB_ROOM = 25e3, HB_P = 20e3, MAX = 6, PROJECT = 'golf-70cfb';
const ID = /^[a-z0-9]{12}$/, rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), v => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join('');
const ses = { get(k) { try { return JSON.parse(sessionStorage.getItem('game.golf.' + k)); } catch (e) { return null; } }, set(k, v) { try { v == null ? sessionStorage.removeItem('game.golf.' + k) : sessionStorage.setItem('game.golf.' + k, JSON.stringify(v)); } catch (e) {} } };
const N = { me: rid(), name: '', ready: false, busy: 0, people: [], rooms: [], room: null, rid: '', players: new Map(), invite: null, off: -1e15, max: MAX, on: () => {} };
const emit = (k, v) => { try { N.on(k, v); } catch (e) { console.error(e); } };
let db, F, loading, subs = {}, tick, lastOn = 0, lastRoom = 0, lastP = 0, mine = null, seenRoom = 0;
const D = (...p) => F.doc(db, ...p), now = () => Date.now() + (N.off > -1e14 ? N.off : 0), ms = t => t && t.toMillis ? t.toMillis() : 0;
const name = v => { const n = String(v == null ? '' : v).slice(0, 12); return n ? GolfName.show(n) : '?'; };
const quiet = p => p.catch(e => { N.err = e && e.code; if (N.err === 'permission-denied') emit('denied'); });
const quick = p => Promise.race([quiet(p), new Promise(r => setTimeout(r, 5000))]);   // 끊겨 있으면 답이 안 오므로 5초까지만
const stop = k => { if (subs[k]) { subs[k](); delete subs[k]; } };
/* 서버 시각 어림: 방금 받은 문서의 가장 새 시각으로 맞춤 */
const clock = s => { if (s.metadata.fromCache || s.metadata.hasPendingWrites) return; s.docs.forEach(d => { const t = ms(d.data().t); if (t) N.off = Math.max(N.off, t - Date.now()); }); };

function load() {
  if (N.ready) return Promise.resolve(); if (loading) return loading;
  return loading = new Promise((ok, no) => { if (window.FB) return ok(); const s = document.createElement('script'); s.src = 'vendor/firestore.js'; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s); })
    .then(() => { F = window.FB; const app = F.initializeApp(KEY ? { projectId: PROJECT, apiKey: KEY } : { projectId: PROJECT }); db = F.getFirestore(app); if (window.GOLF_EMU) F.connectFirestoreEmulator(db, ...window.GOLF_EMU); return KEY ? sign(app) : 0; }).then(() => { N.ready = true; tick = setInterval(beat, 5000); })
    .catch(e => { loading = null; throw e; });
}
async function sign(app) { const a = F.initializeAuth(app, { persistence: [F.browserLocalPersistence, F.inMemoryPersistence] }); if (window.GOLF_EMU) F.connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true }); await a.authStateReady(); const u = a.currentUser || (await F.signInAnonymously(a)).user; N.uid = u.uid; auth = a; N.tok = await u.getIdToken(); }
let auth = null; const own = o => N.uid ? Object.assign(o, { u: N.uid }) : o;   // 내가 만든 문서라는 표시
/* 순위 올리기(로그인 켰을 때): 기록과 마지막 올린 시각을 한꺼번에 써서 연달아 올리기를 막음 */
async function score(t, b, e) { await load(); const w = F.writeBatch(db), d = F.doc(F.collection(db, t, b, 's')); w.set(d, own(Object.assign({}, e))); w.set(D('lim', N.uid), { t: F.serverTimestamp() }); await w.commit(); return d.path; }
/* 내가 올린 순위 기록 지우기 */
async function unscore(p) { await load(); await F.deleteDoc(F.doc(db, p)); }
/* 접속 표시 켜기 */
async function online(nick) { await load(); N.name = name(nick); lastOn = 0; if (N.off < -1e14 && !document.hidden) { await writeOn(); await sync(); } else beat(); if (!subs.inv) subs.inv = F.onSnapshot(F.query(F.collection(db, 'rm'), F.where('v', '==', N.me), F.limit(3)), s => { const d = s.docs.map(x => ({ id: x.id, ...x.data({ serverTimestamps: 'estimate' }) })).filter(r => r.v === N.me && now() - ms(r.t) < 70e3 && r.id !== N.rid && ID.test(r.id)); N.invite = d[0] ? { id: d[0].id, n: name(d[0].n), c: d[0].c === 9 ? 9 : 3, l: [0, 1, 2].includes(d[0].l) ? d[0].l : 1 } : null; emit('invite', N.invite); }, () => stop('inv')); }
/* 기기 시계가 틀려도 되게, 방금 쓴 내 접속 표시의 서버 시각으로 맞춤. 한 번만.
   내 기기에 있던 것과 내용이 같으면 서버 확인은 metadata 만 바뀌므로 includeMetadataChanges 가 있어야 알림이 옴 */
const sync = () => new Promise(ok => { const off = F.onSnapshot(F.query(F.collection(db, 'on'), F.orderBy('t', 'desc'), F.limit(1)), { includeMetadataChanges: true }, s => { if (s.metadata.fromCache || s.metadata.hasPendingWrites) return; clock(s); ok(); setTimeout(() => off(), 0); }, ok); setTimeout(ok, 5000); });
function writeOn() { lastOn = Date.now(); return quick(F.setDoc(D('on', N.me), own({ n: N.name, b: N.rid ? 2 : N.busy, t: F.serverTimestamp() }))); }
function beat() {
  if (!N.ready || !N.name) return; const t = Date.now();
  if (!document.hidden && t - lastOn > HB_ON) writeOn();
  if (N.room && N.room.h === N.me && t - lastRoom > HB_ROOM) patch({});
  if (N.rid && mine && t - lastP > HB_P) push();
  if (N.rid) emit('beat'); if (auth && auth.currentUser) auth.currentUser.getIdToken().then(t => { N.tok = t; }, () => {});
}
function setBusy(b) { if (N.busy === b) return; N.busy = b; if (N.ready && N.name && !N.rid) writeOn(); }
/* 대기실: 접속자와 방 목록 */
function lobby(on) {
  if (!on) { stop('on'); stop('rm'); return; } if (subs.on) return;
  subs.on = F.onSnapshot(F.query(F.collection(db, 'on'), F.orderBy('t', 'desc'), F.limit(40)), s => { clock(s); N.people = s.docs.filter(d => d.id !== N.me && ID.test(d.id)).map(d => { const v = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, n: name(v.n), b: v.b | 0, t: ms(v.t) }; }); emit('lobby'); }, e => { stop('on'); emit('fail', e.code); });
  subs.rm = F.onSnapshot(F.query(F.collection(db, 'rm'), F.orderBy('t', 'desc'), F.limit(30)), s => { clock(s); N.rooms = s.docs.filter(d => ID.test(d.id)).map(d => { const v = d.data({ serverTimestamps: 'estimate' }); return { id: d.id, h: String(v.h), n: name(v.n), c: v.c === 9 ? 9 : 3, l: clampLv(v.l), st: v.st ? 1 : 0, k: Math.min(MAX, v.k | 0), t: ms(v.t) }; }); if (N.off > -1e14) for (const r of N.rooms) if (now() - r.t > 6e5) quiet(F.deleteDoc(D('rm', r.id))); emit('lobby'); }, e => { stop('rm'); emit('fail', e.code); });
}
const clampLv = l => [0, 1, 2].includes(l) ? l : 1;
const livePeople = () => N.people.filter(p => now() - p.t < 100e3), liveRooms = () => N.rooms.filter(r => now() - r.t < 70e3);

/* 방 */
function patch(o) { if (!N.room) return Promise.resolve(); lastRoom = Date.now(); const r = Object.assign({}, N.room, o); Object.assign(N.room, o); return quiet(F.setDoc(D('rm', N.rid), own({ h: r.h, n: r.n, s: r.s, c: r.c, l: r.l, st: r.st, g: r.g, v: r.v, k: r.k, pl: r.pl, t: F.serverTimestamp() }))); }
async function create(o) { const id = rid(); N.rid = id; N.room = Object.assign({ h: N.me, n: N.name, s: 1, c: 3, l: 1, st: 0, g: 0, v: '', k: 1, pl: [] }, o); N.err = ''; const ok = await Promise.race([patch({}).then(() => !N.err), new Promise(r => setTimeout(r, 8000, false))]);
  if (!ok) { N.rid = ''; N.room = null; quiet(F.deleteDoc(D('rm', id))); throw new Error('create'); } return enter(id); }   // 인터넷이 끊기면 답이 영영 안 오므로 8초까지만 기다림
async function join(id) { if (!ID.test(id)) return 'gone'; const d = await F.getDoc(D('rm', id)); if (!d.exists()) return 'gone'; const r = d.data(); if (now() - ms(r.t) > 90e3) return 'gone'; if (r.k >= MAX) return 'full'; N.rid = id; N.room = null; return enter(id); }
function enter(id, keep) {
  N.players = new Map(); seenRoom = Date.now(); ses.set('room', { me: N.me, id });
  if (!keep) { mine = { n: N.name, j: Math.round(now()), g: 0, f: 0, s: '' }; push(); } writeOn();
  subs.room = F.onSnapshot(D('rm', id), d => { if (N.rid !== id) return; if (!d.exists()) { if (!d.metadata.fromCache) { N.roomGone = true; emit('closed'); } return; } const v = d.data({ serverTimestamps: 'estimate' }); seenRoom = Date.now(); if (N.room && N.room.h === N.me && d.metadata.hasPendingWrites) return; const o = N.room; N.room = { h: String(v.h), n: name(v.n), s: Math.min(999999, Math.max(1, v.s | 0)), c: v.c === 9 ? 9 : 3, l: clampLv(v.l), st: v.st ? 1 : 0, g: v.g | 0, v: ID.test(v.v) ? v.v : '', k: v.k | 0, pl: (Array.isArray(v.pl) ? v.pl : []).filter(x => typeof x === 'string' && ID.test(x)).slice(0, MAX) }; emit('room', o); }, e => emit('fail', e.code));
  subs.p = F.onSnapshot(F.query(F.collection(db, 'rm', id, 'p'), F.orderBy('j'), F.limit(12)), s => {
    if (N.rid !== id) return; const seen = new Set(); let r = 0;
    s.docs.forEach(d => { if (!ID.test(d.id)) return; seen.add(d.id); const v = d.data({ serverTimestamps: 'estimate' }), p = N.players.get(d.id) || {}; p.gone = false; p.n = name(v.n); p.j = v.j; p.g = v.g | 0; p.f = Math.min(9, Math.max(0, v.f | 0)); if (p.raw !== v.s) { p.raw = v.s; p.moved = Date.now(); p.s = parse(v.s); } N.players.set(d.id, p); });
    s.docChanges().forEach(c => { const p = N.players.get(c.doc.id); if (p) p.seen = Date.now(); });
    for (const [k, p] of N.players) if (!seen.has(k)) p.gone = true;
    let i = 0; for (const [k, p] of N.players) if (!p.gone) { if (k === N.me) r = i; i++; }
    if (r >= MAX && !(N.room && N.room.st)) { leave(); emit('closed', 'full'); return; }
    emit('players');
  }, e => emit('fail', e.code));
  return 'ok';
}
function push(o) { if (!mine || !N.rid) return; if (o) Object.assign(mine, o); lastP = Date.now(); return quiet(F.setDoc(D('rm', N.rid, 'p', N.me), own(Object.assign({}, mine, { t: F.serverTimestamp() })))); }
function leave() {
  const id = N.rid, host = N.room && N.room.h === N.me; if (!id) return; stop('room'); stop('p'); N.rid = ''; ses.set('room', null);
  quiet(F.deleteDoc(D('rm', id, 'p', N.me))); if (host) { for (const [k, p] of N.players) if (p.gone === false && Date.now() - p.seen > 60e3) quiet(F.deleteDoc(D('rm', id, 'p', k))); quiet(F.deleteDoc(D('rm', id))); }
  N.room = null; N.roomGone = N.returning = false; mine = null; N.players = new Map(); if (N.name) writeOn();
}
function decline() { const i = N.invite; if (!i) return; N.invite = null; quiet(F.updateDoc(D('rm', i.id), { v: '', t: F.serverTimestamp() })); }
/* 남이 보낸 공 상태는 숫자 범위를 모두 확인하고 씀 */
function parse(t) {
  let v; try { v = JSON.parse(t); } catch (e) { return null; } if (!v || typeof v !== 'object') return null; const num = (x, a, b) => typeof x === 'number' && x >= a && x <= b;
  if (!num(v.i, 0, 8) || v.i % 1 || !num(v.k, 0, 30) || !num(v.x, -900, 900) || !num(v.z, -900, 900) || !num(v.q, 0, 1e6)) return null;
  const sc = (Array.isArray(v.c) ? v.c : []).slice(0, 9).filter(x => num(x, 1, 20) && x % 1 === 0); let sh = null; const a = v.h;
  if (Array.isArray(a) && a.length === 9 && a.every(x => typeof x === 'number' && isFinite(x)) && num(a[0], -900, 900) && num(a[1], -900, 900) && num(a[2], -10, 10) && num(a[3], 0, 8) && a[3] % 1 === 0 && num(a[4], 0, 1.1) && num(a[5], -2, 2) && num(a[6], -1, 1) && num(a[7], -1, 1) && num(a[8], 0, 60)) sh = a;
  return { i: v.i, k: v.k | 0, c: sc, x: v.x, z: v.z, q: v.q, h: sh, m: v.m === 2 ? 2 : v.m ? 1 : 0, o: num(v.o, 0, 7) ? v.o | 0 : 0, e: [0, 1, 2].map(i => Array.isArray(v.e) && num(v.e[i], 0, 20) ? v.e[i] | 0 : 0) };
}
/* 새로고침 · 앱 전환으로 다시 열렸을 때 하던 대결로 돌아가기 */
async function back(nick) { const r = ses.get('room'); if (!r || !ID.test(r.me) || !ID.test(r.id)) return null; ses.set('room', null); N.me = r.me; N.name = name(nick); await load(); const [a, b] = await Promise.all([F.getDoc(D('rm', r.id)), F.getDoc(D('rm', r.id, 'p', r.me))]); if (!a.exists() || !b.exists()) return null; const v = b.data(), R = a.data(); if (!R.st || v.g !== R.g || !R.pl.includes(N.me)) { quiet(F.deleteDoc(D('rm', r.id, 'p', r.me))); return null; } mine = { n: name(v.n), j: v.j, g: v.g, f: v.f, s: v.s }; N.rid = r.id; N.returning = true; enter(r.id, true); await online(nick); push(); return { f: v.f, s: parse(v.s) }; }
/* 화면을 떠날 때: 접속 표시와 기다리던 방을 지움(경기 중이면 돌아올 수 있게 남김) */
const bye = p => { if (window.GOLF_EMU) return; try { fetch(`https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/${p}`, { method: 'DELETE', keepalive: true, headers: N.tok ? { Authorization: 'Bearer ' + N.tok } : {} }).catch(() => {}); } catch (e) {} };
addEventListener('pagehide', () => { if (!N.ready || !N.name) return; bye('on/' + N.me); if (N.rid && !(N.room && N.room.st)) { bye(`rm/${N.rid}/p/${N.me}`); if (N.room && N.room.h === N.me) bye('rm/' + N.rid); } });
document.addEventListener('visibilitychange', () => { if (!N.ready || !N.name) return; if (document.hidden) { if (!N.rid) quiet(F.deleteDoc(D('on', N.me))); lastOn = 0; } else { const t = Date.now(); seenRoom = t; for (const p of N.players.values()) { p.seen = t; p.moved = t; } lastOn = 0; beat(); if (N.rid) push(); } });
window.GolfNet = Object.assign(N, { secure: !!KEY, score, unscore, load, online, setBusy, lobby, livePeople, liveRooms, create, join, leave, patch, push, invite: null, decline, back, hostSilent: () => Date.now() - seenRoom > 70e3 });
})();
