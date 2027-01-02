/* vrmgolfer.js — VRoid로 만든 캐릭터(VRM)를 골퍼로 씀. 스윙 계산은 golfer.js 의 pose/stand 를 그대로 받고, 여기서는 진짜 뼈대에 맞춰 팔 · 다리를 다시 풂
   머리카락과 치마는 VRM 흔들림 뼈로 움직임. 캐릭터 파일을 받지 못하면 원래 모델을 씀 */
(function () {
'use strict';
const T = THREE, Base = GolfGolfer, { clamp, lerp, sstep } = GolfCore, V = (x, y, z) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
const KEY = ['sol', 'dan', 'bada', 'noeul', 'haneul', 'byeol', 'iseul', 'garam'], bytes = {}, first = {}, chars = window.GolfChars = window.GolfChars || {}, wait = {};
/* 캐릭터 파일은 쓸 때 받음(한 명 약 2MB). script 태그라 file:// 에서도 열림 */
const need = k => wait[k] || (wait[k] = new Promise((ok, no) => { if (chars[k]) return ok(); const e = document.createElement('script'); e.src = 'js/char_' + k + '.js?v=21'; e.onload = ok; e.onerror = () => { delete wait[k]; no(new Error('캐릭터 파일을 받지 못함: ' + k)); }; document.head.append(e); }));
/* tools/char_pack.py 로 눌러 담은 캐릭터를 원래 GLB 로 되돌림: 성분별 차이값 → 좌표 */
function unpack(u) {
  const S = FL.inflateSync(u), n = new DataView(S.buffer, S.byteOffset).getUint32(0, true), { j, c } = JSON.parse(new TextDecoder().decode(S.subarray(4, 4 + n))); let p = 4 + n; const B = new ArrayBuffer(j.buffers[0].byteLength);
  c.forEach((o, i) => {
    const at = j.bufferViews[i].byteOffset; if (o.n != null) { new Uint8Array(B, at, o.n).set(S.subarray(p, p + o.n)); p += o.n; return; }
    const w = +o.t[1], N = o.m, C = o.c, R = o.s || C, mask = w === 4 ? 0xffffffff : (1 << 8 * w) - 1, out = o.lo ? new Float32Array(B, at, N * C) : new (w === 1 ? Uint8Array : w === 2 ? Uint16Array : Uint32Array)(B, at, N * R);
    for (let k = 0; k < C; k++) { let v = 0; for (let q = 0; q < N; q++) { let z = 0; for (let b = 0; b < w; b++) z |= S[p + b * N + q] << 8 * b; z >>>= 0; v = (v + ((z >>> 1) ^ -(z & 1))) & mask; if (w === 4) v >>>= 0; out[q * R + k] = o.lo ? o.lo[k] + v * o.k[k] : v; } p += w * N; }
  });
  let t = new TextEncoder().encode(JSON.stringify(j)); const L = (t.length + 3) & ~3, G = new Uint8Array(28 + L + B.byteLength), D = new DataView(G.buffer); G.fill(32, 20, 20 + L); G.set(t, 20); G.set(new Uint8Array(B), 28 + L);
  [0x46546c67, 2, G.length, L, 0x4e4f534a].forEach((v, i) => D.setUint32(i * 4, v, true)); D.setUint32(20 + L, B.byteLength, true); D.setUint32(24 + L, 0x004e4942, true); return G.buffer;
}
const buf = k => { if (!bytes[k]) { const s = atob(chars[k]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); bytes[k] = u[0] === 0x67 && u[1] === 0x6c && u[2] === 0x54 ? u.buffer : unpack(u); chars[k] = 1; } return bytes[k]; };
/* 한 사람 읽기. 두 번째부터는 모양 · 그림을 함께 씀(대결에서 메모리 절약) */
async function load(k, o) {
  await need(k);   const L = new GolfVRM.GLTFLoader(); L.register(p => new GolfVRM.VRMLoaderPlugin(p)); const vrm = (await L.parseAsync(buf(k), '')).userData.vrm, F = first[k] || (first[k] = []); let n = 0;
  vrm.scene.traverse(m => { if (!m.isMesh) return; m.frustumCulled = false; m.castShadow = o.shadow; m.receiveShadow = false; const s = F[n] || (F[n] = { geo: m.geometry, maps: [] }); n++; if (s.geo !== m.geometry) { m.geometry.dispose(); m.geometry = s.geo; }
    [].concat(m.material).forEach((q, i) => { q.toneMapped = false;  for (const t of ['map', 'shadeMultiplyTexture', 'outlineWidthMultiplyTexture']) if (q[t]) { const c = s.maps[i + t]; if (c && c !== q[t]) { q[t].dispose(); q[t] = c; } else { q[t].anisotropy = 4; s.maps[i + t] = q[t]; } } }); 
    if (!o.line && Array.isArray(m.material)) m.material.forEach(q => { if (q.isOutline) q.visible = false; }); });
  return vrm;
}
/* 긴 소매 끝이 손목보다 길면 손을 꺾을 때 손이 소매를 뚫으므로, 옷감만 손목 3.5cm 앞에서 끝나게 줄임(몸·손은 그대로) */
function cuff(vrm) {
  const h = vrm.humanoid.getRawBoneNode('leftHand'); vrm.scene.updateMatrixWorld(true); const end = Math.abs(h.getWorldPosition(new T.Vector3()).x) - .035;
  vrm.scene.traverse(m => { if (!m.isSkinnedMesh || /SKIN/.test([].concat(m.material)[0].name) || !/Body/i.test(m.name)) return; const g = m.geometry; if (g.userData.cuff) return; g.userData.cuff = 1;
    const p = g.attributes.position, I = g.index, ids = new Set(); for (let k = 0, n = I ? I.count : p.count; k < n; k++) ids.add(I ? I.getX(k) : k);
    let max = 0; for (const i of ids) max = Math.max(max, Math.abs(p.getX(i))); if (max <= end) return;   // 짧은 소매는 그대로
    const from = end - .12; for (const i of ids) { const x = p.getX(i), a = Math.abs(x); if (a > from) p.setX(i, Math.sign(x) * (from + (a - from) * (end - from) / (max - from))); } p.needsUpdate = true; });   // 끝 무늬가 남게 비례해서 줄임
}
const basis = (x, y, z) => Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
const GAP = .022, TOUCH = .0205;   // 손목 뼈 ~ 손잡이 중심 거리, 손가락 뼈 ~ 손잡이 중심 거리(m)
const flat = (v, n) => v.clone().addScaledVector(n, -v.dot(n)).normalize();
const ik = (a, c, l1, l2, pole) => { const n = c.clone().sub(a), L = Math.min(n.length(), (l1 + l2) * .9985); n.normalize(); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), q = flat(pole, n); return [a.clone().addScaledVector(n, x).addScaledVector(q, y), q, a.clone().addScaledVector(n, L)]; };

class Golfer extends Base {
  wear(id) {
    if (this.fit === id) return; const k = KEY[id]; this.real = !!(k && window.GolfVRM); super.wear(id); if (!this.real) return;
    for (const c of this.root.children) c.visible = false; const root = this.root;
    this.ready = load(k, this.o).then(vrm => {
      if (this.root !== root) return; this.vrm = vrm; cuff(vrm); const H = vrm.humanoid; this.B = {}; this.R = {}; H.normalizedHumanBonesRoot.updateMatrixWorld(true);
      for (const n of Object.keys(H.humanBones)) { const b = this.B[n] = H.getNormalizedBoneNode(n); if (b) this.R[n] = b.getWorldPosition(V(0, 0, 0)); }
      this.w = {}; this.dye(); root.add(vrm.scene); this.club.visible = true; this.reset = 3; this.key = ''; const l = this.last; if (l) this[l[0]](...l[1]);
    }).catch(e => { console.error(e); if (this.root === root) { this.real = false; for (const c of root.children) c.visible = true; this.key = ''; const l = this.last; if (l) this[l[0]](...l[1]); } });
  }
  /* 옷 색: 상의 · 하의 그림 위에 색을 곱함(신발 · 피부는 그대로) */
  tint(c) { if (this.tc === c) return; this.tc = c; this.dye(); }
  dye() { if (!this.vrm) return; const c = new T.Color(this.tc || '#ffffff'); this.vrm.scene.traverse(m => { if (m.isMesh) for (const q of [].concat(m.material)) if (/(Tops|Bottoms|Onepiece).*CLOTH/.test(q.name) && !q.isOutline) { if (!q._c) { q._c = q.color.clone(); q._s = q.shadeColorFactor.clone(); } q.color.copy(q._c).multiply(c); q.shadeColorFactor.copy(q._s).multiply(c); } }); }
  dispose() { if (this.vrm) { this.root.remove(this.vrm.scene); this.vrm.scene.traverse(m => { if (m.isSkinnedMesh) m.skeleton.dispose(); if (m.isMesh) [].concat(m.material).forEach(q => q.dispose()); }); this.vrm = null; } super.dispose(); }
  place(x, y, z, a) { const p = this.g.position, px = p.x, pz = p.z; super.place(x, y, z, a); if (Math.hypot(p.x - px, p.z - pz) > 1) this.reset = 2; }
  pose(t, k) { this.last = ['pose', [t, k]]; super.pose(t, k); }
  stand(q, s) { this.last = ['stand', [q, s]]; super.stand(q, s); }
  /* 뼈의 세계 방향(골퍼 기준)을 정하면 부모에 맞춰 넣음 */
  rot(n, q, parent) { this.w[n] = q; this.B[n].quaternion.copy(this.w[parent] || Q()).invert().multiply(q); }
  off(a, b, q) { return this.R[b].clone().sub(this.R[a]).applyQuaternion(q); }
  body(b, grip) {
    if (!this.real) return super.body(b, grip); if (!this.vrm) return;
    const { lean, hip, sh, hp } = b, st = this.standing, X = V(1, 0, 0), qh = Q().setFromEuler(new T.Euler(lean * (b.tilt || .55), hip, 0, 'YXZ')), ax = V(b.side || 0, Math.cos(lean), Math.sin(lean)).normalize(), qt = Q().setFromUnitVectors(V(0, 1, 0), ax).multiply(Q().setFromAxisAngle(V(0, 1, 0), sh * .8));
    this.w = {}; const P = { hips: V(hp.x, hp.y - (st ? .012 : .022), hp.z) }; this.B.hips.position.copy(P.hips); this.rot('hips', qh, '-');
    let pv = 'hips'; for (const [n, k] of [['spine', .1], ['chest', .55], ['upperChest', 1]]) { P[n] = P[pv].clone().add(this.off(pv, n, this.w[pv])); this.rot(n, qh.clone().slerp(qt, k), pv); pv = n; }
    P.neck = P.upperChest.clone().add(this.off('upperChest', 'neck', qt)); const qd = Q().setFromEuler(new T.Euler(b.head[0], b.head[1], b.head[2], 'YXZ')); this.rot('neck', qt.clone().slerp(qd, .5), 'upperChest'); this.rot('head', qd, 'neck');
    const mid = P.upperChest.clone().add(this.off('upperChest', 'leftUpperArm', qt)).lerp(P.upperChest.clone().add(this.off('upperChest', 'rightUpperArm', qt)), .5), at = (x, y, z) => V(x, y - .402, z).applyQuaternion(qt).add(mid);
    const { H, cd, cx, len, left, pole } = grip(at), cy = cd.clone().negate(), cz = cx.clone().cross(cy);
    /* 손목 목표. 팔이 닿지 않으면 클럽째 어깨 쪽으로 당겨 두 손이 손잡이에서 떨어지지 않게 함 */
    const th = st ? 1.35 : .98, f = cd.clone().multiplyScalar(Math.cos(th)).addScaledVector(cx.clone().cross(cd).normalize(), Math.sin(th));
    const palm = s => this.R[s + 'MiddleProximal'].distanceTo(this.R[s + 'Hand']) - .006;   // 손목에서 손잡이 중심까지(손가락 쪽)
    const wrist = x => H.clone().addScaledVector(cy, left ? .02 : x > 0 ? .032 : -.036).addScaledVector(f, -palm(x > 0 ? 'left' : 'right')).addScaledVector(cx, x * GAP);
    for (let i = 0; i < 4; i++) for (const [s, x] of [['left', 1], ['right', -1]]) {
      if (left && x > 0) continue; const C = s + 'Shoulder', A = s + 'UpperArm', reach = this.R[s + 'LowerArm'].distanceTo(this.R[A]) + this.R[s + 'Hand'].distanceTo(this.R[s + 'LowerArm']);
      const S = P.upperChest.clone().add(this.off('upperChest', C, qt)).add(this.off(C, A, qt)), d = wrist(x).sub(S), over = d.length() - (reach * .985 + .045); if (over > 0) H.addScaledVector(d.normalize(), -over);
    }
    this.club.position.copy(H); this.club.quaternion.copy(basis(cx, cy, cz)); this.shaft.scale.y = len; this.shaft.position.y = -len / 2; for (const h of [this.headW, this.headI, this.headP]) h.position.set(0, -len, 0);
    for (const [s, x] of [['left', 1], ['right', -1]]) {
      const free = left && x > 0, A = s + 'UpperArm', F = s + 'LowerArm', W = s + 'Hand', C = s + 'Shoulder', l1 = this.R[F].distanceTo(this.R[A]), l2 = this.R[W].distanceTo(this.R[F]);
      P[C] = P.upperChest.clone().add(this.off('upperChest', C, qt)); const S0 = P[C].clone().add(this.off(C, A, qt));
      let hq = null, wr; if (free) wr = left.clone(); else { const Y = cx.clone().multiplyScalar(x), Xa = f.clone().multiplyScalar(x); hq = basis(Xa, Y, Xa.clone().cross(Y)); wr = wrist(x); }
      /* 팔이 모자라면 어깨뼈가 따라 나감 */
      const d = wr.clone().sub(S0), over = d.length() - (l1 + l2) * .985; let qc = qt.clone(); if (over > 0) { const arm = S0.clone().sub(P[C]), want = arm.clone().addScaledVector(d.normalize(), Math.min(.06, over * 1.25)); const t = Q().setFromUnitVectors(arm.normalize(), want.normalize()); qc = t.multiply(qt); } this.rot(C, qc, 'upperChest');
      const S = P[C].clone().add(this.off(C, A, qc)), [e, , end] = ik(S, wr, l1, l2, free ? pole : V(x * .7, -.8, -.3).applyQuaternion(qt)), q = flat(S.clone().add(end).multiplyScalar(.5).sub(e).negate(), end.clone().sub(S).normalize());
      const d1 = e.clone().sub(S).normalize(), d2 = end.clone().sub(e).normalize(), mk = d => { const Xa = d.clone().multiplyScalar(x), Z = flat(q.clone().negate(), d); return basis(Xa, Z.clone().cross(Xa), Z); }; this.rot(A, mk(d1), C);
      let q2 = mk(d2); if (hq) { /* 손목 비틀림의 절반은 아래팔이 나눠 가짐 */ const Xa = d2.clone().multiplyScalar(x), y0 = V(0, 1, 0).applyQuaternion(q2), y1 = flat(V(0, 1, 0).applyQuaternion(hq), Xa), a = Math.atan2(y0.clone().cross(y1).dot(Xa), y0.dot(y1)); q2 = Q().setFromAxisAngle(Xa, a * .55).multiply(q2); } this.rot(F, q2, A); this.rot(W, hq || q2.clone().multiply(Q().setFromEuler(new T.Euler(0, 0, x * .12))), F);
      if (free) this.relax(s, x); else this.wrap(s, x, V(x * palm(s), -GAP, 0), cd.clone().applyQuaternion(hq.clone().invert()));
      /* 다리 */
      const U = s + 'UpperLeg', K = s + 'LowerLeg', G = s + 'Foot', E = s + 'Toes', up = x < 0 ? b.up : 0, heel = x > 0 ? b.heel || 0 : 0, fx = x * b.feet * .9, hj = P.hips.clone().add(this.off('hips', U, qh)), pi = up * .85 + heel, yaw = (x > 0 ? .26 : -.1) + up * .9, tY = this.R[G].y - this.R[E].y, tZ = this.R[E].z - this.R[G].z, an = V(fx + up * .05, this.R[E].y + tY * Math.cos(pi) + tZ * Math.sin(pi), up * .05);
      const [kn, kq] = ik(hj, an, this.R[K].distanceTo(this.R[U]), this.R[G].distanceTo(this.R[K]), V(fx * (x < 0 ? 1 - up * 3 : 1) * .8 + up * .5 + (x > 0 ? -.55 * (b.load || 0) : .5 * (b.drive || 0) * (1 - up)), 0, 1)), lg = d => { const Y = d.clone().negate(), Z = flat(kq, d); return basis(Y.clone().cross(Z), Y, Z); };
      this.rot(U, lg(kn.clone().sub(hj).normalize()), 'hips'); this.rot(K, lg(an.clone().sub(kn).normalize()), U); this.rot(G, Q().setFromEuler(new T.Euler(pi, yaw, 0, 'YXZ')), K); this.B[E].quaternion.setFromEuler(new T.Euler(-pi, 0, 0));
    }
  }
  /* 손을 편하게 편 모양(만세하는 손) */
  relax(s, x) {
    for (const [n, o] of [['Index', 0], ['Middle', .06], ['Ring', .1], ['Little', .14]]) for (const [m, r] of [['Proximal', 1.15], ['Intermediate', 1.45], ['Distal', .75]]) this.B[s + n + m].quaternion.setFromAxisAngle(V(0, 0, 1), -x * (r + o) * .18);
    for (const [m, r] of [['Metacarpal', .25], ['Proximal', .45], ['Distal', .5]]) this.B[s + 'Thumb' + m].quaternion.setFromEuler(new T.Euler(0, x * r * .2, 0));
  }
  /* 손잡이를 감싸 쥠. 손 기준 좌표에서 손잡이 중심선(점 A, 방향 d)을 두고, 마디마다 겉면에 닿을 때까지 구부림 */
  wrap(s, x, A, d) {
    const at = n => this.R[s + n].clone().sub(this.R[s + 'Hand']), out = p => { const v = p.clone().sub(A); return v.addScaledVector(d, -v.dot(d)); };
    for (const n of ['Index', 'Middle', 'Ring', 'Little']) {
      const J = ['Proximal', 'Intermediate', 'Distal'].map(m => at(n + m)), seg = [J[1].clone().sub(J[0]), J[2].clone().sub(J[1])]; seg.push(seg[1].clone().multiplyScalar(.85));
      let p = J[0].clone(), sum = 0;
      ['Proximal', 'Intermediate', 'Distal'].forEach((m, i) => {
        const max = [1.6, 1.85, 1.3][i], end = a => p.clone().add(seg[i].clone().applyAxisAngle(V(0, 0, 1), -x * (sum + a))); let a = 0;
        while (a < max && out(end(a + .05)).length() > TOUCH) a += .05;
        this.B[s + n + m].quaternion.setFromAxisAngle(V(0, 0, 1), -x * a); p = end(a); sum += a;
      });
    }
    /* 엄지: 손가락 반대편에서 손잡이를 따라 헤드 쪽으로 눕힘 */
    const side = V(x, 0, 0).addScaledVector(d, -d.x * x).normalize(), under = V(0, -1, 0).addScaledVector(d, d.y).normalize(), face = side.multiplyScalar(-.8).addScaledVector(under, .6).normalize();
    const J = ['Metacarpal', 'Proximal', 'Distal'].map(m => at('Thumb' + m)), q = Q(); let p = J[0].clone(), t = p.clone().sub(A).dot(d);
    ['Metacarpal', 'Proximal', 'Distal'].forEach((m, i) => {
      const seg = i < 2 ? J[i + 1].clone().sub(J[i]) : J[2].clone().sub(J[1]).multiplyScalar(.9), len = seg.length(); t += len * [.45, .75, .85][i];
      const aim = A.clone().addScaledVector(d, t).addScaledVector(face, TOUCH + .001).sub(p).normalize(), rest = seg.clone().normalize();
      const local = aim.clone().applyQuaternion(q.clone().invert()), turn = Q().setFromUnitVectors(rest, local); this.B[s + 'Thumb' + m].quaternion.copy(turn); q.multiply(turn); p.addScaledVector(rest.applyQuaternion(q), len);
    });
  }
  tick(dt, wx, wz) {
    if (!this.real) return super.tick(dt, wx, wz); if (!this.vrm) return; this.s0 += dt; this.bl -= dt; if (this.bl < -.16) this.bl = 1.8 + Math.random() * 3.2; if (this.mt > 0) { this.mt -= dt; if (this.mt <= 0) this.md = 0; }
    this.hopT = Math.max(0, (this.hopT || 0) - dt); this.root.position.y = this.hopT > 0 ? Math.abs(Math.sin(this.hopT * 7.5)) * .07 : 0;
    const E = this.vrm.expressionManager, k = 1 - Math.exp(-dt * 12), f = this.face || (this.face = { happy: 0, sad: 0 }); f.happy += ((this.md === 2 ? 1 : 0) - f.happy) * k; f.sad += ((this.md === 3 ? 1 : 0) - f.sad) * k; E.setValue('happy', f.happy); E.setValue('sad', f.sad); E.setValue('blink', this.bl < 0 ? Math.sin(clamp(-this.bl / .16, 0, 1) * Math.PI) * (1 - f.happy) : 0);
    /* 바람은 머리카락 · 치마의 중력 방향을 기울여 줌(세계 좌표) */
    const M = this.vrm.springBoneManager, a = this.g.rotation.y, c = Math.cos(a), s = Math.sin(a), gu = .6 + .4 * Math.sin(this.s0 * 1.9) + .25 * Math.sin(this.s0 * 4.3), X = ((wx || 0) * c + (wz || 0) * s) * gu, Z = (-(wx || 0) * s + (wz || 0) * c) * gu;
    for (const j of M.joints) { const t = j.settings; if (j._g == null) j._g = t.gravityPower; const hair = !/Skirt/i.test(j.bone.name), w = Math.min(1, Math.hypot(X, Z) / 14) * (hair ? 1 : .35), L = Math.hypot(X, Z) || 1; t.gravityDir.set(X / L * w, -.6, Z / L * w).normalize(); t.gravityPower = Math.max(j._g, hair ? .12 : .04) + w * .22; }
    this.vrm.scene.updateWorldMatrix(true, false); if (this.reset) { this.vrm.humanoid.update(); this.vrm.scene.updateMatrixWorld(true); M.reset(); this.reset--; } this.vrm.update(Math.min(dt, .04));
  }
}
Golfer.CAST = Base.CAST; window.GolfGolfer = Golfer;
})();
