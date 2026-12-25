# 네 사람이 함께 쓰는 색칠 도구. 옷 그림의 자리는 모두 1024 기준
from PIL import ImageDraw
def lum(a): return (a[..., :3] @ [.3, .59, .11])[..., None] / 255
def hairs(lo, mid, hi, shine, gain=1.25):
    def h(a): return tone(a, lo, mid, hi, gain)
    def g(a):   # 머릿결 광택: VRoid가 따로 담은 빛 그림을 머리카락 그림에 합침
        r = h(a); im = J['images'][J['textures'][next(m['emissiveTexture']['index'] for m in J['materials'] if 'Hair_00_HAIR' in m['name'] and 'emissiveTexture' in m)]['source']]; k = np.clip(np.asarray(Image.open(io.BytesIO(view(im['bufferView']))).convert('RGB').resize((a.shape[1], a.shape[0]))).astype(float).mean(-1, keepdims=True) / 255 * 1.1, 0, .85); r[..., :3] = r[..., :3] * (1 - k) + hexc(shine) * k; return r
    return h, g
def eyes(lo, mid, hi, gain=1.12):
    def f(a): s = a[..., :3].max(-1) - a[..., :3].min(-1); m = np.clip((s - 14) / 40, 0, 1)[..., None]; b = tone(a.copy(), lo, mid, hi, gain); a[..., :3] = a[..., :3] * (1 - m) + b[..., :3] * m; return a
    return f
def tint(c, lo=0., k=1.): 
    def f(a): a[..., :3] = hexc(c) * np.clip(lo + lum(a) * k, 0, 1.15); return a
    return f
def boxes(a, l, f): 
    k, w = a.shape[0] / 1024, a.shape[1] / 1024
    for x0, y0, x1, y1, c in l: s = (slice(round(y0 * k), round(y1 * k)), slice(round(x0 * w), round(x1 * w))); a[s][..., :3] = hexc(c) * f[s]
def over(a, f, draw):   # 도형을 그려 넣고 천의 명암을 곱함
    im = Image.new('RGBA', (2048, 2048), (0, 0, 0, 0)); draw(ImageDraw.Draw(im), lambda *p: [v * 2 for v in p]); im = im.resize((a.shape[1], a.shape[0]), Image.BOX); b = np.asarray(im).astype(float); m = b[..., 3:] / 255; a[..., :3] = a[..., :3] * (1 - m) + b[..., :3] * f * m; return a
def skirts(lo, mid, hi, belt, hem=(), gain=.92, plaid=()):   # hem = (위, 아래, 색) 비율
    def f(a):
        H, W = a.shape[:2]; tone(a, lo, mid, hi, gain); sh = np.clip(.45 + lum(a) * 1.3, .6, 1.05) if plaid else None
        for n, off, wd, c, al in plaid:
            s = W / n
            for i in range(n): x = int(i * s + off * s); a[:, x:x + max(1, int(wd * s)), :3] = a[:, x:x + max(1, int(wd * s)), :3] * (1 - al) + (hexc(c) * sh)[:, x:x + max(1, int(wd * s))] * al
            for i in range(int(H / s) + 1): y = int(i * s + off * s); a[y:y + max(1, int(wd * s)), :, :3] = a[y:y + max(1, int(wd * s)), :, :3] * (1 - al) + (hexc(c) * sh)[y:y + max(1, int(wd * s))] * al
        for y0, y1, c in hem: q = slice(int(H * y0), int(H * y1)); k = a[q].mean(-1, keepdims=True) / 110; a[q, :, :3] = np.clip(hexc(c) * np.clip(k * .25 + .75, .6, 1), 0, 255)
        a[:24, :24, :3] = hexc(belt); return a
    return f
def bodies(shorts=None, stripe=None, tights=None):   # 속옷 자리는 속바지로 덮음. tights 는 스타킹 색
    def f(a):
        H, W = a.shape[:2]; q = a[..., :3]; y = np.arange(H)[:, None] / H; x = np.arange(W)[None] / W; side = (x < .238) | (x > .762)
        if tights: m = (((side & (y > .49)) | (~side & (y > .41) & (y < .80))) & (q.max(-1) < 165))[..., None]; a[..., :3] = np.where(m, hexc(tights) * np.clip(.62 + lum(a) * 1.35, 0, 1.4), a[..., :3])
        if shorts: q[(side & (y > .50) & (y < .66)) | (~side & (y > .47) & (y < .665))] = hexc(shorts)
        if stripe: q[side & (y > .8) & (q[..., 2] > q[..., 0] + 25)] = hexc(stripe)
        return a
    return f
def paint(hair, eye, brow, skirt, top, body, shoes=None): return {'EyeIris': (512, eye), 'HairBack': (512, hair[0]), 'Hair_00': (512, hair[1]), 'Bottoms': (1024, skirt), 'Tops': (1024, top), 'Body': (1024, body), 'Face_00_SKIN': (1024, None), 'FaceBrow': (512, brow), 'Eyeline': (512, None), 'EyeWhite': (256, None), 'FaceMouth': (256, None), 'EyeHighlight': (512, None), 'Shoes': (512, shoes)}
def fixer(tops, shoes, shade=(.72, .68, .74), lit=.93):   # 테두리선 색을 옷마다 맞춤(안쪽이 보여도 어색하지 않게)
    L = {'Tops': tops, 'Shoes': shoes, 'SKIN': [.17, .045, .03]}
    def f(m, q):
        for k, c in L.items():
            if k in m['name']: q['outlineColorFactor'] = list(c)
        if 'Bottoms' in m['name']: q['outlineWidthMode'] = 'none'; m['doubleSided'] = True   # 스윙 때 주름 안쪽 테두리가 비치지 않게
        if 'Tops' in m['name']: q['shadeColorFactor'] = list(shade); m['pbrMetallicRoughness']['baseColorFactor'] = [lit, lit, lit, 1]
    return f
def dressed(**k): tuck(**{'cut': 1.07, **k}); belt((.006, .012), y0=1.056); hide('Body', (.83, 1.27, .17), (1.2, 1.315, .11))
