"""vrm_pack.py 가 만든 js/char_*.js 를 더 작게 눌러 담습니다(폰 첫 로딩 줄이기).
사용: python tools/char_pack.py js/char_sol.js ...   이미 눌린 파일은 건너뜁니다. 필요: pip install numpy
쓰지 않는 꼭짓점을 빼고, 좌표는 16비트로 바꾼 뒤 앞 값과의 차이만 남겨 deflate 로 압축. 푸는 쪽은 js/vrmgolfer.js 의 unpack"""
import sys, re, json, struct, base64, zlib
import numpy as np
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def pack(path):
    s = open(path, encoding='utf-8').read(); m = max(re.finditer(r'[A-Za-z0-9+/=]{1000,}', s), key=lambda q: len(q.group())); G = base64.b64decode(m.group())
    if G[:4] != b'glTF': return print(path, '이미 눌림')
    n = struct.unpack('<I', G[12:16])[0]; J = json.loads(G[20:20 + n]); B = G[28 + n:]; A = J['accessors']; BV = J['bufferViews']
    def rd(i):
        a = A[i]; c = NC[a['type']]; dt = np.dtype(CT[a['componentType']]); v = BV[a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or dt.itemsize * c
        return np.ndarray((a['count'], c), dt, B, o, (st, dt.itemsize)).copy()
    D = {}; kind = {}
    for me in J['meshes']:                       # 꼭짓점 묶음마다 쓰는 것만 남김
        gr = {}
        for p in me['primitives']: gr.setdefault(p['attributes']['POSITION'], []).append(p)
        for ps in gr.values():
            ix = [rd(p['indices'])[:, 0].astype(int) for p in ps]; use = np.unique(np.concatenate(ix)); mp = np.full(A[ps[0]['attributes']['POSITION']]['count'], -1); mp[use] = np.arange(len(use))
            for p, q in zip(ps, ix): D[p['indices']] = mp[q][:, None].astype('<u2' if len(use) < 65535 else '<u4'); kind[p['indices']] = 'i'
            for p in ps:
                for at in [p['attributes'], *p.get('targets', [])]:
                    for k, i in at.items():
                        if i not in D: D[i] = rd(i)[use]; kind[i] = k
    img = {i['bufferView'] for i in J['images']}; out = bytearray(); nv = []; cod = []; vmap = {}
    def view(raw, o, **x): nv.append(dict(buffer=0, byteLength=raw, **x)); cod.append(o); return len(nv) - 1
    for i, a in enumerate(A):
        if 'bufferView' not in a: continue
        r = D.get(i); k = kind.get(i); o = {}
        if r is None: r = rd(i); k = 'raw'
        c = r.shape[1]; a['count'] = len(r); a.pop('byteOffset', None); x = {}
        if k == 'raw': o = {'n': r.nbytes}; out.extend(r.tobytes()); a['componentType'] = {v: q for q, v in CT.items()}[r.dtype.str.replace('|', '')]; a['bufferView'] = view(r.nbytes, o); continue
        if k == 'i': q = r; t = 'u2' if r.dtype.itemsize == 2 else 'u4'; o = {'t': t}; a['componentType'] = 5123 if t == 'u2' else 5125
        elif r.dtype == np.dtype('<f4'):
            lo = r.min(0); rg = np.maximum(r.max(0) - lo, 1e-9); q = np.round((r - lo) / rg * 65535).astype('<u2'); o = {'t': 'u2', 'lo': [float(f'{v:.9g}') for v in lo], 'k': [float(f'{v / 65535:.9g}') for v in rg]}; a['componentType'] = 5126
            if k == 'POSITION' : a['min'] = [float(v) for v in lo]; a['max'] = [float(v) for v in lo + rg]
        elif k == 'WEIGHTS_0' and r.dtype.itemsize == 2:
            q = np.round(r / 65535 * 255).astype(int); q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); q = q.astype('u1'); o = {'t': 'u1'}; a['componentType'] = 5121
        elif k == 'JOINTS_0' and r.max() < 256: q = r.astype('u1'); o = {'t': 'u1'}; a['componentType'] = 5121
        else: q = r; o = {'t': 'i1' if r.dtype.itemsize == 1 else 'u2'}
        w = q.dtype.itemsize; ut = {1: 'u1', 2: '<u2', 4: '<u4'}[w]; u = q.view(ut) if q.dtype.kind == 'i' else q.astype(ut); d = np.diff(u, axis=0, prepend=np.zeros((1, c), ut)).astype(ut); sg = d.astype({1: 'i1', 2: '<i2', 4: '<i4'}[w]); z = ((sg.astype(np.int64) << 1) ^ (sg.astype(np.int64) >> 63)).astype(np.uint64) & ((1 << 8 * w) - 1); z = z.astype(ut)
        by = z.T.reshape(c, -1).copy().view('u1').reshape(c, -1, w)                                   # 성분별 · 바이트별로 모음
        for a1 in range(c):
            for b1 in range(w): out.extend(by[a1, :, b1].tobytes())
        o.update(c=c, m=len(r)); el = 4 if 'lo' in o else w; st = c * el
        if k == 'NORMAL' and w == 1: x['byteStride'] = o['s'] = st = 4      # 4바이트 간격에 맞춤
        a['bufferView'] = view(len(r) * st, o, **x)
    for i in J['images']: v = BV[i['bufferView']]; b = B[v.get('byteOffset', 0):][:v['byteLength']]; out.extend(b); i['bufferView'] = view(len(b), {'n': len(b)})
    off = 0
    for v in nv: v['byteOffset'] = off; off += (v['byteLength'] + 3) & ~3
    J['bufferViews'] = nv; J['buffers'] = [{'byteLength': off}]; h = json.dumps({'j': J, 'c': cod}, separators=(',', ':'), ensure_ascii=False).encode(); z = zlib.compressobj(9, zlib.DEFLATED, -15); R = z.compress(struct.pack('<I', len(h)) + h + bytes(out)) + z.flush()
    t = s[:m.start()] + base64.b64encode(R).decode() + s[m.end():]; open(path, 'w', encoding='utf-8', newline='\n').write(t); print(path, len(s) // 1024, 'KB →', len(t) // 1024, 'KB')
for p in sys.argv[1:]: pack(p)
