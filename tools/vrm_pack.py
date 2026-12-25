"""VRoid가 내보낸 VRM을 게임용으로 줄이고 색을 바꿔 js 파일로 만듭니다.
사용: python tools/vrm_pack.py _vroid/Sol.vrm js/char_sol.js sol
file:// 로 열어도 읽히도록 base64 문자열로 담습니다. 필요: pip install pillow numpy"""
import sys, json, struct, io, base64
import numpy as np
from PIL import Image
src, out, who = sys.argv[1:4]
raw = open(src, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; J = json.loads(raw[20:20 + n]); B = raw[28 + n:]
VRM = J['extensions']['VRMC_vrm']
view = lambda i: B[J['bufferViews'][i].get('byteOffset', 0):][:J['bufferViews'][i]['byteLength']]
CT = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def acc(i):
    a = J['accessors'][i]; c = NC[a['type']]; dt = CT[a['componentType']]
    if 'bufferView' in a:
        v = J['bufferViews'][a['bufferView']]; st = v.get('byteStride', 0); w = np.dtype(dt).itemsize * c; q = view(a['bufferView'])[a.get('byteOffset', 0):]
        r = np.frombuffer(q[:w * a['count']], dt).reshape(-1, c).copy() if st in (0, w) else np.stack([np.frombuffer(q[k * st:k * st + w], dt) for k in range(a['count'])])
    else: r = np.zeros((a['count'], c), dt)
    if 'sparse' in a:
        s = a['sparse']; ix = np.frombuffer(view(s['indices']['bufferView'])[s['indices'].get('byteOffset', 0):], CT[s['indices']['componentType']], s['count']); r[ix] = np.frombuffer(view(s['values']['bufferView'])[s['values'].get('byteOffset', 0):], dt, s['count'] * c).reshape(-1, c)
    return r

# ── 색 바꾸기 ─────────────────────────────────────────────
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
def tone(a, lo, mid, hi, gain=1.):   # 밝기만 남기고 세 색 사이로 다시 칠함
    l = np.clip((a[..., :3] @ [.3, .59, .11]) / 255 * gain, 0, 1)[..., None]; lo, mid, hi = map(hexc, (lo, mid, hi)); a[..., :3] = np.where(l < .5, lo + (mid - lo) * l * 2, mid + (hi - mid) * (l * 2 - 1)); return a
for _n in ('common', who): exec(open(__file__.replace('vrm_pack.py', 'paint_' + _n + '.py'), encoding='utf-8').read())   # PAINT = {재료 이름 조각: (그림 최대 크기, 함수)}

# ── 그림 ──────────────────────────────────────────────────
buf = bytearray(); views = []; accs = []
def add(b, target=None):
    while len(buf) % 4: buf.append(0)
    v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': len(b)}
    if target: v['target'] = target
    buf.extend(b); views.append(v); return len(views) - 1
images, textures = [], []
def tex(i, size, fn):
    im = Image.open(io.BytesIO(view(J['images'][J['textures'][i]['source']]['bufferView']))).convert('RGBA')
    if fn: im = Image.fromarray(np.clip(fn(np.asarray(im).astype(float)), 0, 255).astype('u1'), 'RGBA')
    if max(im.size) > size: k = size / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    f = io.BytesIO(); im.save(f, 'WEBP', quality=88, alpha_quality=92, method=6, exact=True); images.append({'mimeType': 'image/webp', 'bufferView': add(f.getvalue())}); textures.append({'source': len(images) - 1, 'sampler': 0}); return len(textures) - 1
for m in J['materials']:
    size, fn = next((v for k, v in PAINT.items() if k in m['name']), (512, None)); p = m['pbrMetallicRoughness']; t = {'index': tex(p['baseColorTexture']['index'], size, fn)}; p['baseColorTexture'] = dict(t); m.pop('normalTexture', None); m.pop('emissiveTexture', None); m['emissiveFactor'] = [0, 0, 0]
    q = m['extensions']['VRMC_materials_mtoon']; q['shadeMultiplyTexture'] = dict(t); q.pop('matcapTexture', None); q['matcapFactor'] = [0, 0, 0]; q.pop('rimMultiplyTexture', None)
    if 'outlineWidthMultiplyTexture' in q: q['outlineWidthMultiplyTexture'] = {'index': tex(q['outlineWidthMultiplyTexture']['index'], 256, None)}
    if 'FIX' in globals(): FIX(m, q)

# ── 모양 ──────────────────────────────────────────────────
KEEP = {'happy': 3, 'sad': 4, 'blink': 13, 'relaxed': 2, 'surprised': 5}; order = list(KEEP.values()); done = {}
def put(i, kind):
    if (i, kind) in done: return done[i, kind]
    r = acc(i); a = J['accessors'][i]
    if kind == 'index': r = r.astype('<u2') if r.max() < 65535 else r.astype('<u4')
    if kind in ('POSITION', 'NORMAL', 'TEXCOORD_0'): r = r.astype('<f4')
    if kind == 'NORMAL': r = np.concatenate([np.round(np.clip(r, -1, 1) * 127).astype('i1'), np.zeros((len(r), 1), 'i1')], 1)
    if kind == 'WEIGHTS_0' and r.dtype == np.dtype('<f4'): r = np.round(r * 65535).astype('<u2')
    ct = {'i1': 5120, 'u1': 5121, '<u2': 5123, '<u4': 5125, '<f4': 5126}[{'|i1': 'i1', '|u1': 'u1'}.get(r.dtype.str, r.dtype.str)]
    e = {'bufferView': add(r.tobytes(), 34963 if kind == 'index' else None if kind == 'ibm' else 34962), 'componentType': ct, 'count': len(r), 'type': a['type']}
    if kind == 'NORMAL': views[-1]['byteStride'] = 4; e['normalized'] = True
    if kind == 'WEIGHTS_0': e['normalized'] = True
    if kind == 'POSITION' or kind == 'm': e['min'] = r.min(0).tolist(); e['max'] = r.max(0).tolist()
    accs.append(e); done[i, kind] = len(accs) - 1; return done[i, kind]
RAW = {}   # 고쳐서 새로 만든 꼭짓점
_acc = acc
def acc(i): return RAW[i].copy() if i in RAW else _acc(i)
def newacc(r, like): J['accessors'].append({**{k: J['accessors'][like][k] for k in ('type', 'componentType')}, 'count': len(r)}); RAW[len(J['accessors']) - 1] = r; return len(J['accessors']) - 1
def smooth(P, I):   # 같은 자리 꼭짓점을 묶어 부드러운 법선
    _, w = np.unique(np.round(P, 5), axis=0, return_inverse=True); w = w.ravel(); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros((w.max() + 1, 3))
    for k in range(3): np.add.at(N, w[I[:, k]], f)
    N = N[w]; return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
def part(name): return next((p for m in J['meshes'] for p in m['primitives'] if name in J['materials'][p['material']]['name']), None)
def take(p):   # 한 조각만 따로 떼어 냄
    I = acc(p['indices']).ravel().astype(int); u, I = np.unique(I, return_inverse=True); return {k: acc(v)[u] for k, v in p['attributes'].items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}, I.reshape(-1, 3)
def give(p, A, I): p['attributes'] = {k: newacc(v.astype(_acc(p['attributes'][k]).dtype), p['attributes'][k]) for k, v in A.items()}; p['indices'] = newacc(I.reshape(-1, 1).astype('<u4'), p['indices']); J['accessors'][p['indices']]['componentType'] = 5125
def mixw(js, ws):   # 뼈 영향 섞기: 큰 것 넷만 남김
    js = np.concatenate(js, 1); ws = np.concatenate(ws, 1).astype(float); oj = np.zeros((len(js), 4), js.dtype); ow = np.zeros((len(js), 4))
    for i in range(len(js)):
        d = {}
        for a, b in zip(js[i], ws[i]): d[a] = d.get(a, 0) + b
        for k, (a, b) in enumerate(sorted(d.items(), key=lambda t: -t[1])[:4]): oj[i, k] = a; ow[i, k] = b
    return oj, ow / ow.sum(1, keepdims=True)
def hide(name, *boxes):   # 옷에 가려지는 살은 지움. 칸은 (아래 y, 위 y, 반폭 x)
    p = part(name); A, I = take(p); c = A['POSITION'][I]; keep = np.ones(len(I), bool)
    for a, b, x in boxes: keep &= ~((c[:, :, 1] > a) & (c[:, :, 1] < b) & (abs(c[:, :, 0]) < x)).all(1)
    give(p, A, I[keep])
def belt(uv, low='Bottoms', y0=1.072, y1=1.112, w=.101, zc=.043, zh=.0835, tilt=.0, n=48):   # 허리띠. uv 는 아랫단 그림에서 단색으로 칠한 자리
    p = part(low); A, I = take(p); m = len(A['POSITION']); pts = []; pr = [(y0, .97), (y0 + .002, 1.02), ((y0 + y1) / 2, 1.0), (y1 - .002, 1.01), (y1, .95)]
    for y, k in pr:
        for j in range(n): a = j / n * 2 * np.pi; pts.append((np.sin(a) * w * k, y + tilt * np.cos(a), zc + np.cos(a) * zh * k))
    P = np.array(pts); L = len(pr); t = np.array([q for i in range(L - 1) for j in range(n) for a, b in [(i * n + j, i * n + (j + 1) % n)] for q in ((a, b, a + n), (b, b + n, a + n))]) + m; hi = A['POSITION'][:, 1] > y0 - .02; ix = np.where(hi)[0]; near = [ix[np.argsort(((A['POSITION'][ix] - q) ** 2).sum(1))[:3]] for q in P]
    Jn, Wt = mixw([A['JOINTS_0'][[q[k] for q in near]] for k in range(3)], [A['WEIGHTS_0'][[q[k] for q in near]] / 3 for k in range(3)])
    N = np.stack([P[:, 0] / w ** 2, P[:, 1] * 0, (P[:, 2] - zc) / zh ** 2], 1); N /= np.linalg.norm(N, axis=1, keepdims=True); B = {'POSITION': P, 'NORMAL': N, 'TEXCOORD_0': np.tile(uv, (len(P), 1)), 'JOINTS_0': Jn, 'WEIGHTS_0': Wt}; give(p, {k: np.concatenate([A[k], B[k]]) for k in A}, np.concatenate([I, t]))
def subdivide(A, I):   # 삼각형 하나를 넷으로
    e = np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1); u, k = np.unique(e, axis=0, return_inverse=True); k = k.reshape(3, -1) + len(A['POSITION']); B = {}
    for n, v in A.items():
        if n not in ('JOINTS_0', 'WEIGHTS_0'): B[n] = np.concatenate([v, (v[u[:, 0]] + v[u[:, 1]]) / 2])
    Jn, Wt = mixw([A['JOINTS_0'][u[:, 0]], A['JOINTS_0'][u[:, 1]]], [A['WEIGHTS_0'][u[:, 0]] / 2, A['WEIGHTS_0'][u[:, 1]] / 2]); B['JOINTS_0'] = np.concatenate([A['JOINTS_0'], Jn]); B['WEIGHTS_0'] = np.concatenate([A['WEIGHTS_0'], Wt])
    a, b, c = I.T; x, y, z = k; return B, np.concatenate([np.stack(t, 1) for t in ((a, x, z), (x, b, y), (z, y, c), (x, y, z))])
def tuck(top='Tops', low='Bottoms', waist=1.105, start=1.215, cut=1.05, w=.094, zc=.043, zh=.076):
    """윗옷을 아랫단 안으로 넣어 입은 모양. waist 허리선 높이, w 허리 반폭, zc·zh 앞뒤 중심과 반깊이"""
    p = part(top); A, I = subdivide(*take(p)); P = A['POSITION'].astype(float); y = P[:, 1]; body = (abs(P[:, 0]) < .19) & (y < start); near = P[(abs(y - waist) < .025) & (abs(P[:, 0]) < .19)]; W, z0, z1 = abs(near[:, 0]).max(), near[:, 2].min(), near[:, 2].max()
    q = np.clip((start - y) / (start - waist), 0, 1); q = q * q * (3 - 2 * q); d = np.clip((waist - y) / .05, 0, 1); sx = (1 + (w / W - 1) * q) * (1 - .10 * d); sz = (1 + (zh / ((z1 - z0) / 2) - 1) * q) * (1 - .10 * d); c0 = (z0 + z1) / 2; c1 = c0 + (zc - c0) * q
    P[body, 0] = (P[:, 0] * sx)[body]; P[body, 2] = (c1 + (P[:, 2] - c0) * sz)[body]; keep = ~(y[I] < cut).all(1); I = I[keep]
    S, _ = take(part(low)); hit = np.where(body & (y < waist + .03))[0]
    for i in hit: k = np.argmin(((S['POSITION'] - P[i]) ** 2).sum(1)); A['JOINTS_0'][i] = S['JOINTS_0'][k]; A['WEIGHTS_0'][i] = S['WEIGHTS_0'][k]
    A['POSITION'] = P; n = smooth(P, I); A['NORMAL'][body] = n[body]; give(p, A, I)
def cuffs(x0=.40, x1=.518, top='Tops'):   # 긴 소매 끝이 손을 덮지 않게 손목 앞에서 끝내고 아래팔에만 붙임
    p = part(top); A, I = take(p); P = A['POSITION']; m = abs(P[:, 0]); e = m.max(); f = m > x0; sk = next(n['skin'] for n in J['nodes'] if n.get('mesh') is not None and any(q is p for q in J['meshes'][n['mesh']]['primitives'])); jn = J['skins'][sk]['joints']; H = VRM['humanoid']['humanBones']
    P[f, 0] = np.sign(P[f, 0]) * (x0 + (m[f] - x0) * (x1 - x0) / (e - x0))
    for s, b in ((1, 'leftLowerArm'), (-1, 'rightLowerArm')): g = f & (P[:, 0] * s > 0); A['JOINTS_0'][g] = 0; A['JOINTS_0'][g, 0] = jn.index(H[b]['node']); A['WEIGHTS_0'][g] = 0; A['WEIGHTS_0'][g, 0] = 1 if A['WEIGHTS_0'].dtype.kind == 'f' else np.iinfo(A['WEIGHTS_0'].dtype).max
    give(p, A, I)
if 'SHAPE' in globals(): SHAPE()
for m in J['meshes']:
    for p in m['primitives']:
        p['indices'] = put(p['indices'], 'index'); p['attributes'] = {k: put(v, k) for k, v in p['attributes'].items() if k in ('POSITION', 'NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0')}
        if p.get('targets'): p['targets'] = [{'POSITION': put(p['targets'][k]['POSITION'], 'm')} for k in order]
        p.pop('extras', None)
    m.pop('extras', None); m.pop('weights', None)
for s in J['skins']: s['inverseBindMatrices'] = put(s['inverseBindMatrices'], 'ibm')
pr = VRM['expressions']['preset']; VRM['expressions'] = {'preset': {k: {**pr[k], 'morphTargetBinds': [{**b, 'index': i} for b in pr[k]['morphTargetBinds']]} for i, k in enumerate(KEEP)}}
VRM['meta'].pop('thumbnailImage', None); VRM.pop('firstPerson', None); VRM.pop('lookAt', None)
S = J['extensions']['VRMC_springBone']; S['springs'] = [s for s in S['springs'] if s.get('name') in ('Hair', 'Skirt')]
J.update(images=images, textures=textures, bufferViews=views, accessors=accs, samplers=[{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], buffers=[{'byteLength': len(buf)}])
j = json.dumps(J, ensure_ascii=False, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); buf += b'\0' * (-len(buf) % 4)
glb = struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(buf)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(buf), b'BIN\0') + buf
open(out, 'w').write('/* ' + who + ' — VRoid Studio로 만든 캐릭터. tools/vrm_pack.py 로 만든 파일이라 직접 고치지 않습니다 */\n(window.GolfChars = window.GolfChars || {}).' + who + ' = "' + base64.b64encode(glb).decode() + '";\n')
print(len(raw), '->', len(glb), 'js', len(glb) * 4 // 3, 'textures', sum(views[i['bufferView']]['byteLength'] for i in images))
