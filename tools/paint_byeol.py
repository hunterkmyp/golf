# 별이: 분홍 양쪽 올림머리 · 보라 눈 · 별 티셔츠 · 보라 치마
P1, Y = '#e0709c', '#ffcf5a'
def top(a):   # 앞판 y 80~430 · 뒤판 y 590~945
    f = np.clip(.45 + lum(a) * 2.7, .7, 1.12); a[..., :3] = hexc('#fff3f4') * np.clip(f, 0, 1)
    def d(p, q):
        for o in (0, 512):
            for s in (-1, 1): p.polygon(q(512 + s * 480, 100 + o, 512 + s * 452, 120 + o, 512 + s * 372, 240 + o, 512 + s * 410, 250 + o), fill=P1); p.line(q(512 + s * 432, 120 + o, 512 + s * 354, 236 + o), fill=Y, width=18)
        p.line(q(412, 86, 440, 112, 476, 126, 512, 130, 548, 126, 584, 112, 612, 86), fill=P1, width=40); p.line(q(400, 598, 624, 598), fill=P1, width=32)
        for X, Y0, R, c in [(512, 210, 34, Y), (606, 262, 13, P1), (420, 258, 11, '#8f7ad0')]:
            v = []
            for i in range(10): t = -np.pi / 2 + i * np.pi / 5; r = R * (1 if i % 2 == 0 else .45); v += [X + np.cos(t) * r * 1.7, Y0 + np.sin(t) * r]
            p.polygon(q(*v), fill=c)
    return over(a, np.clip(f, 0, 1), d)
PAINT = paint(hairs('#8f3560', '#e288ac', '#ffd9e6', '#fff0f5', 1.3), eyes('#33145c', '#8a63d2', '#ead6ff', 1.2), tint('#c4668e', .5), skirts('#3b2a66', '#7a62bd', '#c4b2ec', Y, [(.87, .89, Y), (.91, .925, '#ffffff')]), top, bodies(shorts='#4a3780'))
FIX = fixer([.17, .06, .09], [.10, .07, .09], (.80, .66, .76))
def SHAPE(): dressed(start=1.25)
