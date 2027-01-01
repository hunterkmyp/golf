/* battle.js — 실시간 대결 진행: 대기실 · 방 · 상대 골퍼 표시 · 홀 맞추기 · 결과
   모두 같은 코스를 동시에 치고, 홀마다 다 끝나면 함께 다음 홀로 감 */
(function () {
'use strict';
const T = THREE, C = GolfCore, N = GolfNet, { clamp, sstep } = C, $ = id => document.getElementById(id);
const CLOCK = 40, HUE = ['#e8a13a', '#3f8fd2', '#c86bb5', '#4db38a', '#8d7bdc', '#d9694a'], LV = ['쉬움', '보통', '프로'], V = new T.Vector3(), r6 = v => Math.round(v * 1e6) / 1e6, r3 = v => Math.round(v * 1e3) / 1e3;
window.GolfBattle = function (X) {
  const { G, W, S, FX, opt, store, esc, toast, open, closeLayer, diffText, dist } = X;
  const B = { on: false, g: 0, pl: [], f: 0, q: 0, sh: null, m: 0, left: CLOCK, riv: new Map(), shown: '', auto: false, wait: 0, end: false, err: '' };
  const isHost = () => N.room && N.room.h === N.me, sheet = k => { const e = $('bt'); return e && e.dataset.k === k ? e : null; };
  const nick = () => store.get('nick', '');
  let lastHtml = '', lock = null;
  const paint = (e, h) => { if (e && lastHtml !== h) { lastHtml = h; e.innerHTML = h; } };
  const wake = async on => { try { if (on && navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => { lock = null; }; } else if (!on && lock) { const l = lock; lock = null; l.release(); } } catch (e) {} };

  /* ── 창: 이름 → 대기실 → 방 ── */
  function menu(msg) {
    if (N.rid && !B.on && !B.busy) return room(); lastHtml = '';
    if (!nick()) { open(`<header><h2>실시간 대결</h2><p>다른 사람에게 보일 닉네임을 정해 주세요</p></header><main id="bt" data-k="name"><input type="text" id="btName" maxlength="12" placeholder="닉네임 (12자까지)" aria-label="닉네임"><p class="note">${msg || ''}</p><div class="btns"><button class="btn" data-a="titlemenu">뒤로</button><button class="btn main" data-a="b:name">들어가기</button></div></main>`); return; }
    open(`<header><h2>실시간 대결</h2><p id="btHead">접속하는 중…</p></header><main id="bt" data-k="lobby"><div id="btBody" class="cols"></div><div class="btns"><button class="btn" data-a="b:out">뒤로</button><button class="btn main" data-a="b:make">방 만들기</button></div></main>`);
    B.err = ''; if (!navigator.onLine) { B.err = '인터넷에 연결되지 않아 대결을 할 수 없어요.'; return lobby(); } N.online(nick()).then(() => { N.lobby(true); lobby(); }).catch(() => { B.err = '인터넷에 연결되지 않아 대결을 할 수 없어요.'; lobby(); });
  }
  function lobby() {
    if (!sheet('lobby')) return; const P = N.livePeople(), R = N.liveRooms(), st = ['대기 중', '혼자 치는 중', '대결 중']; $('btHead').textContent = B.err ? '연결 안 됨' : `${nick()} 님 · 접속한 사람 ${P.length + 1}명`;
    if (B.err) return paint($('btBody'), `<p class="note">${B.err}</p>`);
    paint($('btBody'), `<section><h3>방</h3>${R.length ? R.map(r => `<button class="row" data-a="b:join:${r.id}" ${r.k >= N.max ? 'disabled' : ''}><b>${esc(r.n)}</b><em>${r.k}/${N.max}명</em><small>${r.c}홀 · ${LV[r.l]} · ${r.k >= N.max ? '가득 참' : r.st ? '경기 중, 다음 판부터' : '눌러서 들어가기'}</small></button>`).join('') : '<p class="note">열린 방이 없어요. 방을 만들면 접속한 사람에게 보여요.</p>'}</section><section><h3>접속한 사람</h3>${P.length ? P.map(p => `<div class="row"><b>${esc(p.n)}</b>${p.b === 2 ? '' : `<button class="mini" data-a="b:call:${p.id}">대결 신청</button>`}<small>${st[p.b] || st[0]}</small></div>`).join('') : '<p class="note">지금은 다른 사람이 없어요.</p>'}</section>`);
  }
  function room() {
    lastHtml = ''; open(`<header><h2>대결 방</h2><p id="btHead"></p></header><main id="bt" data-k="room"><div id="btBody" class="cols"></div><div class="btns"><button class="btn" data-a="b:leave">방 나가기</button><button class="btn main" id="btGo" data-a="b:go"></button></div></main>`); drawRoom();
  }
  const here = () => [...N.players].filter(([, p]) => !p.gone && Date.now() - p.seen < 60e3);
  function drawRoom() {
    const R = N.room, L = here(), h = isHost(), go = $('btGo'); if (!sheet('room') || !go) return;   // 시작하는 순간에는 창 내용이 이미 바뀌어 있음
    if (!R) { $('btHead').textContent = '들어가는 중…'; return; }
    $('btHead').textContent = `${R.n} 님의 방 · ${L.length}/${N.max}명`; go.hidden = !h; go.disabled = L.length < 2; go.textContent = L.length < 2 ? '상대를 기다리는 중' : '시작';
    const seg = (k, v, a) => h ? `<div class="seg">${a.map(([q, t]) => `<button data-a="b:${k}:${q}" class="${v === q ? 'on' : ''}">${t}</button>`).join('')}</div>` : `<b>${a.find(q => q[0] === v)[1]}</b>`;
    const P = h ? N.livePeople().filter(p => p.b !== 2 && !N.players.has(p.id)) : [];
    paint($('btBody'), `<section><ul class="seats">${Array.from({ length: N.max }, (_, i) => L[i] ? `<li><i style="background:${HUE[i]}"></i><b>${esc(L[i][1].n)}</b>${L[i][0] === R.h ? '<small>방장</small>' : ''}</li>` : '<li class="no">빈자리</li>').join('')}</ul></section><section><div class="opt"><span>홀 수</span>${seg('c', R.c, [[3, '3홀'], [9, '9홀']])}<span>난이도</span>${seg('l', R.l, [[0, '쉬움'], [1, '보통'], [2, '프로']])}</div>${h ? (P.length ? `<h3>접속한 사람 부르기</h3>${P.slice(0, 8).map(p => `<div class="row"><b>${esc(p.n)}</b><button class="mini" data-a="b:inv:${p.id}" ${R.v === p.id ? 'disabled' : ''}>${R.v === p.id ? '부르는 중' : '부르기'}</button></div>`).join('')}` : '<p class="note">방이 목록에 보여요. 누가 들어올 때까지 기다리면 됩니다.</p>') : `<p class="note">${R.st ? '경기가 진행 중이에요. 다음 판부터 함께 칩니다.' : '방장이 시작하면 함께 시작해요.'}</p>`}</section>`);
  }
  /* 화면 위에 뜨는 대결 신청 */
  function banner() {
    const e = $('inv'), i = N.invite, ok = i && opt.inv && !B.on && !N.rid; if (!ok) { e.hidden = true; return; } if (e.dataset.id === i.id && !e.hidden) return; e.dataset.id = i.id;
    e.innerHTML = `<p><b>${esc(i.n)}</b> 님의 대결 신청<br><small>${i.c}홀 · ${LV[i.l]}</small></p><button class="btn" data-b="no">거절</button><button class="btn main" data-b="yes">받기</button>`; e.hidden = false; S.invite(); if (navigator.vibrate) try { navigator.vibrate([60, 60, 60]); } catch (x) {}
  }
  $('inv').addEventListener('click', e => { const b = e.target.dataset.b; if (!b) return; const i = N.invite; $('inv').hidden = true; if (b === 'no') N.decline(); else if (i) enter(i.id); });
  async function enter(id) { if (B.busy) return; B.busy = true; toast('들어가는 중…', 900); let r; try { r = await N.join(id); } catch (e) { r = 'net'; } B.busy = false; if (r === 'ok') { B.g = 0; N.lobby(false); if (G.round) X.title(); room(); } else { menu(); toast(r === 'full' ? '방이 가득 찼어요' : r === 'gone' ? '없어진 방이에요' : '연결하지 못했어요', 1800); $('toast').parentNode === $('hud') || 0; } }
  const seed = () => 1 + Math.floor(Math.random() * 999999);
  function begin() { const L = here().map(p => p[0]).slice(0, N.max); if (!isHost() || L.length < 2) return; B.auto = false; N.patch({ st: 1, g: N.room.g + 1, s: seed(), pl: L, k: L.length, v: '' }); start(); }
  function act(a) {
    const [k, v] = a.split(':');
    if (k === 'menu') menu();
    else if (k === 'name') { const n = $('btName').value.trim().slice(0, 12); if (!n) return; if (GolfName.bad(n)) return menu('쓸 수 없는 말이 들어 있어요. 다른 닉네임을 넣어 주세요.'); store.set('nick', n); menu(); }
    else if (k === 'out') { N.lobby(false); if (G.round) X.title(); else X.titleMenu(); }
    else if (k === 'make' || k === 'call') { if (B.busy) return; B.busy = true; B.auto = k === 'call'; const o = Object.assign({ c: 3, l: opt.level }, store.get('room', {})); N.create({ c: o.c, l: o.l, v: v || '', s: seed() }).then(() => { B.busy = false; B.g = 0; if (sheet('lobby')) room(); else N.leave(); }, () => { B.busy = false; if (sheet('lobby')) { $('btHead').textContent = '방을 만들지 못했어요. 인터넷 연결을 확인해 주세요.'; } }); }
    else if (k === 'join') enter(v);
    else if (k === 'inv') { N.invite2 = v; N.patch({ v }); drawRoom(); }
    else if (k === 'c' || k === 'l') { if (isHost()) { N.patch({ [k]: +v }); store.set('room', { c: N.room.c, l: N.room.l }); drawRoom(); } }
    else if (k === 'go') begin();
    else if (k === 'leave') { quit(); menu(); }
    else if (k === 'quit') { quit(); X.title(); }
    else if (k === 'toroom') { stopRound(); X.title(); if (N.roomGone || !N.room) gone(); else room(); }
  }

  /* ── 시작 ── */
  function start(back) {
    const R = N.room; if (!R || !R.pl.includes(N.me) || (B.g === R.g && B.on)) return; $('inv').hidden = true; N.lobby(false); clearRiv();
    Object.assign(B, { on: true, g: R.g, pl: R.pl.slice(), f: 0, q: 0, sh: null, m: 0, end: false, wait: 0, left: CLOCK, tot: null }); wake(true);
    const now = Date.now(); for (const p of N.players.values()) { p.moved = now; p.seen = now; }
    X.busy(() => { if (!B.on) return; X.startRound(R.s, R.c, R.l, back); B.pl.forEach((u, i) => { if (u !== N.me) addRiv(u, i); }); if (!back) sync(); $('riv').hidden = false; bar(); S.start(); toast(`${B.pl.length}명 대결 시작!`, 2200); });
  }
  function stopRound() { B.on = false; B.end = false; clearRiv(); $('riv').hidden = true; wake(false); }
  function quit() { stopRound(); N.leave(); B.g = 0; }   // 판 번호는 방마다 새로 세므로 비움(안 비우면 다음 방의 첫 판을 이미 한 판으로 착각)
  /* 내 상태 보내기 */
  function sync() { if (!B.on || !G.round) return; const p = G.pos || G.hole.tee; N.push({ g: B.g, f: B.f, s: JSON.stringify({ i: G.ix, k: G.strokes, c: G.scores, x: r3(p.x), z: r3(p.z), q: B.q, h: B.sh, m: B.m, o: W.golfer.fit, e: X.look() }) }); }
  function shot(o) { if (!B.on) return; B.q++; B.m = o.pf ? 2 : 1; B.sh = [r3(o.x), r3(o.z), r6(o.aim), o.club, r6(o.p), r6(o.err), r6(o.curve), r6(o.spin), o.range]; sync(); }
  function rest() { B.m = 0; B.left = CLOCK; sync(); }
  function holeDone() { B.f = G.ix + 1; B.m = 0; B.wait = 0; sync(); const last = B.f === G.round.pars.length; open(`<header><h2>${B.f}번 홀 ${last ? '· 마지막 홀' : ''}</h2><p>파 ${G.hole.par} · 이번 홀 ${G.scores[G.ix]}타</p></header><main id="bt" data-k="wait"><div id="btBody"></div></main>`, 'side'); lastHtml = ''; table(); }

  /* ── 순위 ── */
  const active = p => p && !p.gone && p.g === B.g && Date.now() - p.seen < 50e3 && Date.now() - p.moved < 100e3;
  function score(sc) { return sc.reduce((a, s, i) => a + s - (G.round.pars[i] || 0), 0); }
  function list() {
    const L = B.pl.map((u, i) => { const me = u === N.me, p = N.players.get(u), ok = p && p.g === B.g, s = me ? null : ok && p.s, sc = me ? G.scores : s ? s.c : [], f = me ? B.f : ok ? Math.min(p.f, G.round.pars.length) : 0, ix = me ? G.ix : s ? s.i : 0; return { u, i, me, n: me ? nick() : p ? p.n : '?', sc: sc.slice(0, Math.max(f, 0)), f, ix, k: me ? G.strokes : s ? s.k : 0, gone: !me && !active(p), s }; });
    L.forEach(x => { x.d = score(x.sc); }); const N9 = G.round.pars.length; return L.sort((a, b) => B.end ? (b.f === N9) - (a.f === N9) || (a.f === N9 ? a.d - b.d : b.f - a.f || a.d - b.d) : a.d - b.d || b.f - a.f);
  }
  function bar() {   // 치는 동안 왼쪽 위에 뜨는 순위
    if (!B.on || !G.round) return; const L = list(), far = x => { if (x.gone && x.f < G.round.pars.length) return '자리 비움'; if (x.f > x.ix) return '끝'; if (x.me) return x.k + '타'; if (x.ix !== G.ix) return `${x.ix + 1}번 홀`; const s = x.s; return s ? `${x.k}타 · ${dist(Math.hypot(s.x - G.hole.pin.x, s.z - G.hole.pin.z))}` : ''; }, c = Math.ceil(B.left), t = G.state === 'aim' || G.state === 'meter' || G.state === 'intro';
    const h = `<p class="${c <= 10 && t ? 'hot' : ''}">${t ? `남은 시간 <b>${c}</b>초` : '대결 중'}</p>` + L.map(x => `<div class="${x.me ? 'me' : ''} ${x.gone ? 'gone' : ''}"><i style="background:${x.me ? '#fff' : HUE[x.i]}"></i><span>${esc(x.n)}</span><em>${far(x)}</em><b>${diffText(x.d)}</b></div>`).join(''); if (h !== B.shown) { B.shown = h; $('riv').innerHTML = h; }
  }
  function table() {
    const e = $('btBody'); if (!e || !B.on) return; const L = list(), n = G.round.pars.length, W8 = L.filter(x => !x.me && !x.gone && x.f < B.f); let k = 0;
    const rows = L.map((x, i) => { if (!i || x.d !== L[i - 1].d || (x.f === n) !== (L[i - 1].f === n)) k = i + 1; return `<li class="${x.me ? 'me' : ''}"><strong>${k}</strong><i style="background:${x.me ? '#1c2f25' : HUE[x.i]}"></i><b>${esc(x.n)}</b><small>${x.gone && x.f < n ? '나감' : x.f >= B.f ? (B.end ? '' : '끝냄') : '치는 중'}</small><span>${x.sc.join(' ')}</span><em>${diffText(x.d)}</em></li>`; }).join('');
    paint(e, `<ol class="stand">${rows}</ol><p class="note">${B.end ? '' : B.f === n ? (W8.length ? `${W8.length}명이 아직 치고 있어요` : '') : W8.length ? `${W8.length}명을 기다리는 중 · 모두 끝나면 다음 홀로 갑니다` : '곧 다음 홀로 갑니다'}</p>`);
  }
  function finish() {
    B.end = true; const L = list(), n = G.round.pars.length, me = L.find(x => x.me), full = L.filter(x => x.f === n), pos = 1 + full.filter(x => x.d < me.d).length, tie = full.some(x => !x.me && x.d === me.d), h = isHost(); const rec = store.get('bat', { n: 0, w: 0 }); if (full.length > 1) { rec.n++; if (pos === 1 && !tie) rec.w++; store.set('bat', rec); }
    lastHtml = ''; open(`<header><h2>${full.length < 2 ? '상대가 모두 나갔어요' : pos === 1 ? (tie ? '공동 1등!' : '1등!') : `${pos}등`}</h2><p>${C.THEMES[G.round.theme].name} · ${n}홀 · ${LV[G.round.level]} · 지금까지 ${rec.n}판 ${rec.w}승</p></header><main id="bt" data-k="end"><div id="btBody"></div><p class="note" id="btMsg"></p><div class="btns"><button class="btn" data-a="b:quit">대결 끝내기</button><button class="btn" data-a="b:toroom">방으로</button><button class="btn main" id="btGo" data-a="b:go">한 판 더</button></div></main>`, 'side'); table();
    if (h) N.patch({ st: 0 }); G.cheer = pos === 1 ? 1 : 0; G.ct = 0; W.golfer.mood(pos === 1 ? 2 : 0, 60); if (pos === 1) { S.dip(1.8); S.birdie(2); S.clap(110); W.golfer.hopT = 1.7; } else S.par(); endBtn();
  }
  function endBtn() { const b = $('btGo'); if (!b || !sheet('end')) return; const h = isHost(), n = here().length; b.hidden = !h; b.disabled = n < 2; $('btMsg').textContent = N.roomGone || !N.room ? '방장이 방을 닫았어요.' : h ? (n < 2 ? '방에 남은 사람이 없어요.' : '') : '방장이 한 판 더 시작하면 바로 이어집니다.'; }

  /* ── 상대 골퍼 ── */
  function addRiv(u, i) {
    const low = W.low, g = new GolfGolfer({ line: !low, shadow: !low }), m = new T.Mesh(W.ball.geometry, new T.MeshStandardMaterial({ color: HUE[i], roughness: .4, emissive: HUE[i], emissiveIntensity: .35 })), tr = W.ribbon(170, HUE[i], .8), tag = document.createElement('div'); tag.innerHTML = '<b></b>'; tag.style.setProperty('--c', HUE[i]); tag.firstChild.textContent = (N.players.get(u) || { n: '?' }).n; $('tags').append(tag); W.scene.add(g.g, m, tr.mesh);
    B.riv.set(u, { u, i, g, m, tr, tag, q: -1, ix: -1, b: null, x: 0, z: 0, aim: 0, t: 0, pts: [], k: 0 });
  }
  function clearRiv() { for (const r of B.riv.values()) { W.scene.remove(r.g.g, r.m, r.tr.mesh); r.g.dispose(); r.m.material.dispose(); r.tr.mesh.geometry.dispose(); r.tr.mesh.material.dispose(); r.tag.remove(); } B.riv.clear(); }
  function settle(r, s) { r.b = null; r.x = s.x; r.z = s.z; const p = G.hole.pin; r.aim = Math.atan2(p.x - r.x, -(p.z - r.z)); r.club = C.CLUBS[C.recommend(G.hole, r)]; r.g.setClub(r.club.id); r.g.pose(0); }
  function rivals(dt) {
    const h = G.hole, cam = W.cam; if (!h) return; for (const r of B.riv.values()) {
      const p = N.players.get(r.u), s = p && p.g === B.g ? p.s : null, same = s && s.i === G.ix; if (s && r.g.fit !== s.o) r.g.wear(s.o); if (s && r.lk !== String(s.e)) { r.lk = String(s.e); r.g.tint(GolfGoals.hex('wear', s.e[1])); const c = s.e[0] ? GolfGoals.hex('ball', s.e[0]) : HUE[r.i]; r.m.material.color.set(c); r.m.material.emissive.set(c); r.tr.mesh.material.uniforms.c.value.set(s.e[2] ? GolfGoals.hex('trail', s.e[2]) : HUE[r.i]); }
      if (!same) { r.ix = -1; r.b = null; r.g.g.visible = r.m.visible = r.tr.mesh.visible = false; r.pts = []; r.tag.style.opacity = 0; if (s) r.q = s.i < G.ix ? r.q : -1; continue; }
      if (r.ix !== G.ix) { r.ix = G.ix; r.q = s.m ? s.q - 1 : s.q; r.pts = []; r.b = null; settle(r, s.m && s.h ? { x: s.h[0], z: s.h[1] } : s); }
      if (s.q !== r.q) { r.q = s.q; if (s.h) { const a = s.h, c = C.CLUBS[a[3]]; r.x = a[0]; r.z = a[1]; r.aim = a[2]; r.club = c; r.g.setClub(c.id); r.b = C.shoot(h, { x: a[0], z: a[1] }, a[2], c, a[4], { err: a[5], curve: a[6], spin: a[7], range: a[8] }); r.p = a[4]; r.pf = s.m === 2; r.t = -.55; r.acc = 0; r.pts = []; r.k = 0; r.hold = 0; } else settle(r, s); }
      const put = r.club && r.club.putter, holed = p.f > s.i, b = r.b;
      if (b) { r.t += dt; if (r.t < 0) { r.g.lag = r.t > -.3; r.g.pose(r.t < -.3 ? -clamp((r.t + .55) / .25, 0, 1) : r.t / .3, put ? r.p : 1); } else { if (r.pf === true) { r.pf = 1; FX.perfect(b.x, b.y, b.z, 1, put ? .5 : .8); } if (r.pf && b.mode === 'fly' && Math.random() < .6) FX.trail(b.x, b.y, b.z, 1); r.g.lag = false; r.g.pose(Math.min(1, r.t / (put ? .5 : .62)) * (put ? .8 : 1), put ? .3 + .7 * r.p : .55 + .45 * r.p); r.acc += dt; while (r.acc >= C.DT && b.mode !== 'stop' && b.mode !== 'in') { C.step(b, h, h.wind, null, true); r.acc -= C.DT; if (++r.k % 8 === 0 && !put) r.pts.push([b.x, b.y, b.z, Math.min(1, r.pts.length / 40 + .08)]); } if (r.pts.length) r.tr.set(r.pts); if (b.mode === 'stop' || b.mode === 'in') { r.hold += dt; if (r.hold > 1 && (!s.m || holed)) { settle(r, s); r.pts = []; } } } }
      else if (!holed && Math.hypot(s.x - r.x, s.z - r.z) > .02 && !s.m) settle(r, s);
      const bx = b && r.t >= 0 ? b.x : r.x, bz = b && r.t >= 0 ? b.z : r.z, by = b && r.t >= 0 ? b.y : h.height(r.x, r.z) + C.R, inn = b ? b.mode === 'in' || b.end === 'water' : holed;
      /* 티에서는 모두 같은 자리라 옆에 서서 기다리는 모습으로 */
      let gx = r.x, gz = r.z; if (h.surface(r.x, r.z) === 'tee' && Math.hypot(r.x - h.tee.x, r.z - h.tee.z) < 2) { const n = B.pl.filter(u => u !== N.me).indexOf(r.u), c = Math.cos(r.aim), q = Math.sin(r.aim), o = 2.6 + (n % 3) * 1.5, bk = -.6 + (n > 2 ? -1.7 : 0); gx += c * o + q * bk * -1; gz += q * o + c * bk; }
      const y = h.height(gx, gz); r.g.place(gx, y, gz, r.aim); const cd = Math.hypot(cam.position.x - gx, cam.position.z - gz); let vis = !(holed && !b) && cd < (W.low ? 90 : 170) && cd > 1.6 && G.state !== 'title';
      if (vis && G.pos && (G.state === 'aim' || G.state === 'meter')) { const dx = gx - G.pos.x, dz = gz - G.pos.z, f = dx * Math.sin(G.aim) - dz * Math.cos(G.aim), l = Math.abs(dx * Math.cos(G.aim) + dz * Math.sin(G.aim) - .3); if ((f > 0 && f < 40 && l < .9 + f * .02) || Math.hypot(dx, dz) < 1.5) vis = false; }   // 내 앞을 가리면 숨김
      r.g.g.visible = vis; if (vis) { const w = h.wind, ry = r.g.g.rotation.y, c = Math.cos(ry), n = Math.sin(ry); r.g.tick(dt, w.x * c - w.z * n, w.x * n + w.z * c); } const d = cam.position.distanceTo(V.set(bx, by, bz)), sc = Math.max(.0235, d * .0021 * (cam.fov / 50)); r.m.visible = !inn && !(G.pos && Math.hypot(bx - G.pos.x, bz - G.pos.z) < .3 && !b); r.m.scale.setScalar(sc); r.m.position.set(bx, by - C.R + sc, bz); r.tr.face(cam); if (!r.pts.length) r.tr.mesh.visible = false; r.bx = bx; r.bz = bz; r.live = !inn;
      if (vis && !(b && r.t > .9)) V.set(gx - Math.cos(r.aim) * r.g.bz * .9, y + 2.05, gz - Math.sin(r.aim) * r.g.bz * .9); else V.set(bx, by + Math.max(.25, d * .02), bz); V.project(cam);
      const st = r.tag.style; if (V.z > 1 || Math.abs(V.x) > 1.02 || Math.abs(V.y) > .98 || (inn && !b) || !$('layer').hidden) st.opacity = 0; else { st.opacity = 1; st.transform = `translate(${((V.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - V.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; }
    }
  }
  /* 매 화면 */
  let barT = 0, lastS = 0;
  function frame(dt) {
    if (!B.on || !G.round || G.round.mode !== 'b') return; rivals(dt); const t = Date.now(), real = lastS ? Math.min(1.5, (t - lastS) / 1000) : dt; lastS = t;
    if (G.state === 'aim' || G.state === 'meter' || G.state === 'intro') { const o = Math.ceil(B.left); B.left -= real; if (B.left < 10 && Math.ceil(B.left) !== o && B.left > 0) S.count(); if (B.left <= 0) { B.left = CLOCK; if (!$('layer').hidden) closeLayer(); toast('시간이 다 되어 자동으로 쳤어요', 1600); X.autoShot(); } }
    barT -= dt; if (barT <= 0) { barT = .25; bar(); if (G.state === 'done' && !B.end) { table(); step(.25); } }
  }
  function step(dt) { B.wait += dt; if (B.wait < 3.5) return; const n = G.round.pars.length, busy = B.pl.some(u => u !== N.me && active(N.players.get(u)) && N.players.get(u).f < B.f); if (busy) return; B.wait = -99; if (B.f >= n) finish(); else X.nextHole(); }
  function map(P, g) { if (B.on) for (const r of B.riv.values()) if (r.ix === G.ix && r.live) { const q = P(r.bx, r.bz); g.fillStyle = HUE[r.i]; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 6, 0, 7); g.fill(); g.stroke(); } }

  let lastN = 0;
  N.on = (k, v) => {
    if (k === 'invite') banner(); else if (k === 'lobby') { lobby(); if (sheet('room')) drawRoom(); }
    else if (k === 'room') { const R = N.room; if (N.returning) return; if (R.st && R.pl.includes(N.me) && R.g !== B.g) start(); else { drawRoom(); endBtn(); if (isHost() && N.invite2 && !R.v && !R.st) { if (!N.players.has(N.invite2)) hostToast('상대가 거절했어요'); N.invite2 = ''; } } }
    else if (k === 'players' || k === 'beat') {
      const L = here(); if (isHost() && N.room) { const o = {}; if (N.room.k !== L.length && L.length) o.k = L.length; if (N.room.v && N.players.has(N.room.v)) o.v = ''; if (Object.keys(o).length) N.patch(o); if (o.v === '') N.invite2 = ''; }
      if (k === 'players' && sheet('room') && L.length > lastN && lastN) S.good(); lastN = L.length; drawRoom(); endBtn(); if (B.on && B.end) table();
      if (B.auto && isHost() && !N.room.st && L.length > 1) { B.auto = false; setTimeout(() => { if (isHost() && !N.room.st && sheet('room')) begin(); }, 1500); }
      if (k === 'beat' && !isHost() && !B.on && N.hostSilent()) gone();
    } else if (k === 'closed') { if (v === 'full') { menu(); hostToast('방이 가득 찼어요'); } else if (!B.on) gone(); else endBtn(); }
    else if (k === 'fail' || k === 'denied') { if (sheet('lobby')) { B.err = '대결 서버에 연결할 수 없어요. 잠시 뒤 다시 해 주세요.'; lobby(); } }
  };
  const hostToast = t => { toast(t, 2000); };
  function gone() { if (!N.rid) return; quit(); menu(); hostToast('방장이 방을 닫았어요'); }
  /* 처음 열릴 때: 하던 대결로 돌아가거나, 닉네임이 있으면 접속 표시만 켬 */
  if (/^http/.test(location.protocol) || window.GOLF_EMU) setTimeout(() => { if (!nick()) return; N.back(nick()).catch(() => null).then(r => { if (r) { const go = () => { if (!N.rid) return; if (N.room && N.room.pl.length) { N.returning = false; start(r); toast('하던 대결로 돌아왔어요', 2000); } else setTimeout(go, 200); }; go(); } else if (opt.inv) N.online(nick()).catch(() => {}); }); }, 1500);
  return Object.assign(B, { menu, act, shot, rest, holeDone, frame, map, room, quit, begin, sync, list, invChanged() { banner(); if (opt.inv && nick() && /^http/.test(location.protocol)) N.online(nick()).catch(() => {}); } });
};
})();
