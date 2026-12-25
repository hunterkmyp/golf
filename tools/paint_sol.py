# 솔이: 밝은 밤색 긴 머리 · 초록 눈 · 크림 셔츠 · 솔잎색 치마
G, R = '#2c7a50', '#e2603c'
def top(a):   # 옷깃 · 소매 끝 초록, 가슴에 작은 깃발
    f = np.clip(.22 + lum(a) * .80, 0, 1); a[..., :3] = hexc('#fdf6e6') * f; boxes(a, [(406, 112, 618, 152, G), (388, 152, 636, 174, G), (371, 174, 653, 213, G), (262, 0, 306, 212, G), (718, 0, 762, 212, G), (312, 0, 317, 212, R), (707, 0, 712, 212, R)], f)
    def d(p, q): X, Y = 592, 318; p.rectangle(q(X, Y, X + 2.6, Y + 36), fill=G); p.polygon(q(X + 2.6, Y, X + 26, Y + 8.5, X + 2.6, Y + 17), fill=R); p.ellipse(q(X - 9, Y + 33, X + 12, Y + 39), fill=G)
    return over(a, f, d)
PAINT = paint(hairs('#4a281b', '#a8714c', '#f6d3a0', '#ffe2b0'), eyes('#0c2a1e', '#3f9d55', '#c9f2a0'), None, skirts('#0f3524', '#2f7d52', '#8fc79a', '#1b4a31', [(.865, .915, '#fff8e6')]), top, bodies(shorts='#1d5638', stripe='#2f8a57'))
FIX = fixer([.20, .13, .09], [.10, .07, .06])
def SHAPE(): dressed()
