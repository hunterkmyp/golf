# 단이: 단풍색 양갈래 머리 · 호박색 눈 · 마름모 무늬 니트 조끼 · 낙타색 체크 치마
def top(a):
    k = a.shape[0] / 1024; y = np.arange(a.shape[0])[:, None] / k; peach = ((a[..., 0] - a[..., 2] > 12) & (y > 368))[..., None]; l = lum(a); f = np.clip(.12 + l * .95, 0, 1); a[..., :3] = np.where(peach, hexc('#8f2f3f') * f, hexc('#fffaf0') * np.clip(.25 + l * .8, 0, 1)); v = a.copy()
    def d(p, q):
        for r in range(5):
            for i in range(13):
                X, Y = 72 + i * 73.2, 560 + r * 92; p.polygon(q(X, Y - 46, X + 36, Y, X, Y + 46, X - 36, Y), fill=('#e9cf9c', '#2f5a63')[(i + r) % 2])
        for r in range(6):
            for i in range(14):
                X, Y = 35 + i * 73.2, 514 + r * 92
                for s in (-1, 1): p.line(q(X - 36, Y - 46 * s, X + 36, Y + 46 * s), fill='#f6e6c4', width=5)
    b = over(a.copy(), f, d); a = np.where(peach & (y > 500)[..., None], b, v); boxes(a, [(150, 0, 172, 372, '#8f2f3f'), (852, 0, 874, 372, '#8f2f3f')], np.clip(.25 + l * .8, 0, 1)); return a
PAINT = paint(hairs('#4a1a14', '#b04c2e', '#ffb884', '#ffd2a0'), eyes('#3d1a08', '#d98324', '#ffe590'), tint('#a2492d', .5), skirts('#4a2c16', '#b98a52', '#f2dcb0', '#4a2a1c', [(.93, .945, '#7a2636')], .95, [(14, .0, .30, '#7a2636', .55), (14, .62, .06, '#fff0cc', .85)]), top, bodies(tights='#4a3036'), tint('#a8764c', .1, 1.25))
FIX = fixer([.12, .03, .035], [.06, .03, .02])
def SHAPE(): dressed()
