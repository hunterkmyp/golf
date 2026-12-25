# 하늘: 금빛 땋은 머리 · 하늘색 눈 · 트랙 재킷 · 흰 치마
SKYB = '#3d97d8'
def top(a):   # 원래 남색 자리만 하늘색으로, 흰 줄은 그대로
    q = a[..., :3]; navy = (q[..., 2] - q[..., 0] > 18)[..., None]; f = np.clip(.55 + lum(a) * 2.2, .55, 1.1); a[..., :3] = np.where(navy, hexc(SKYB) * f, q); boxes(a, [(195, 505, 830, 515, '#ffffff')], np.ones_like(f)); return a
PAINT = paint(hairs('#8a5a17', '#dcae48', '#fff0b0', '#fffbe0', 1.35), eyes('#0c3a66', '#4fb4ea', '#d5f7ff'), tint('#b98a35', .5), skirts('#a9b4c4', '#e6ebf2', '#ffffff', '#1f4f86', [(.865, .905, SKYB)], 1.25), top, bodies(shorts='#1f4f86'))
FIX = fixer([.03, .07, .13], [.08, .09, .12], (.62, .70, .86))
def SHAPE(): cuffs(); dressed()
