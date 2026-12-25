# 노을: 은빛 단발 · 분홍 눈 · 청록 어깨 운동복 · 먹색 치마와 레깅스
O, TL, D = '#f0a53c', '#1f929b', '#343a4a'
def top(a):   # 앞판 y 80~430 · 뒤판 y 590~945
    f = np.clip(.45 + lum(a) * 2.7, .7, 1.12); a[..., :3] = hexc(TL) * f; k = 2
    def d(p, q):
        for o in (0, 512):
            for s in (-1, 1): p.polygon(q(512 + s * 480, 100 + o, 512 + s * 452, 120 + o, 512 + s * 372, 240 + o, 512 + s * 410, 250 + o), fill=D); p.line(q(512 + s * 440, 120 + o, 512 + s * 362, 236 + o), fill=O, width=round(11 * k))
        p.line(q(412, 86, 440, 112, 476, 126, 512, 130, 548, 126, 584, 112, 612, 86), fill=O, width=round(20 * k)); p.line(q(400, 598, 624, 598), fill=O, width=round(16 * k))
        X, Y = 600, 178; p.rectangle(q(X, Y, X + 2.6, Y + 32), fill='#ffffff'); p.polygon(q(X + 2.6, Y, X + 24, Y + 8, X + 2.6, Y + 16), fill=O); p.ellipse(q(X - 9, Y + 29, X + 12, Y + 35), fill='#ffffff')
    return over(a, f, d)
PAINT = paint(hairs('#77708f', '#c9c3d8', '#ffffff', '#ffffff', 1.35), eyes('#471038', '#cf4f90', '#ffd3e6', 1.3), tint('#9a93ae', .6), skirts('#171a22', '#3a4050', '#8a93a8', O, [(.89, .93, O)]), top, bodies(tights='#2a2f3d'), tint('#3a3f4e', .05, 1.0))
FIX = fixer([.02, .022, .035], [.015, .015, .02], (.62, .62, .74), 1.)
def SHAPE(): dressed(start=1.25)
