# 이슬: 민트색 짧은 머리 · 청록 눈 · 크림 조끼 · 새싹색 체크 치마
def top(a):
    k = a.shape[0] / 1024; y = np.arange(a.shape[0])[:, None] / k; peach = ((a[..., 0] - a[..., 2] > 12) & (y > 368))[..., None]; l = lum(a); f = np.clip(.12 + l * .95, 0, 1); a[..., :3] = np.where(peach, hexc('#f4ead0') * f, hexc('#e3f4ee') * np.clip(.25 + l * .8, 0, 1)); v = a.copy()
    def d(p, q):   # 가슴을 가로지르는 눈꽃 뜨개 무늬
        for y0, c in [(590, '#3f9f86'), (606, '#e98a63'), (676, '#e98a63'), (690, '#3f9f86')]: p.rectangle(q(60, y0, 964, y0 + 7), fill=c)
        for i in range(28): X = 76 + i * 33; p.polygon(q(X, 624, X + 13, 645, X, 666, X - 13, 645), fill=('#3f9f86', '#e98a63')[i % 2])
        for y0 in (735, 775): 
            for i in range(56): X = 70 + i * 16.4; p.ellipse(q(X, y0, X + 5, y0 + 5), fill='#3f9f86')
        p.line(q(436, 440, 512, 556, 588, 440), fill='#3f9f86', width=16)
    b = over(a.copy(), f, d); return np.where(peach, b, v)
PAINT = paint(hairs('#1c6a5a', '#62c3a4', '#d6ffee', '#effff8', 1.3), eyes('#0b4540', '#2eb096', '#ccfff0'), tint('#3f9a80', .5), skirts('#355a4c', '#8fb79a', '#e6f2dc', '#e98a63', [(.92, .935, '#e98a63')], .95, [(12, .0, .28, '#3f8f78', .5), (12, .6, .07, '#fff8e0', .85)]), top, bodies(shorts='#2c6656'))
FIX = fixer([.16, .12, .07], [.08, .08, .07])
def SHAPE(): dressed()
