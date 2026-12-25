# 바다: 바다색 묶음 머리 · 파란 눈 · 줄무늬 셔츠 · 남색 치마
N = '#24406e'
def top(a):
    f = np.clip(.22 + lum(a) * .80, 0, 1); a[..., :3] = hexc('#ffffff') * f; boxes(a, [(195, y, 830, y + 17, N) for y in range(262, 580, 40)] + [(406, 112, 618, 152, N), (388, 152, 636, 174, N), (371, 174, 653, 213, N), (262, 0, 300, 212, N), (724, 0, 762, 212, N), (308, 0, 316, 212, '#3fa6cf'), (708, 0, 716, 212, '#3fa6cf')], f); return a
PAINT = paint(hairs('#143c62', '#3b8fbd', '#a9e6f2', '#d8fbff'), eyes('#0b2652', '#3d94dc', '#bff3ff'), tint('#2f7ba6', .5), skirts('#101f3c', '#2a4a80', '#7f9fd0', '#f4f1e8', [(.86, .885, '#ffffff'), (.905, .93, '#ffffff')]), top, bodies(shorts='#1b3157'))
FIX = fixer([.09, .10, .16], [.08, .08, .10])
def SHAPE(): dressed()
