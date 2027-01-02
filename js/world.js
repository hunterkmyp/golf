/* world.js — 3D 화면(지형 · 물 · 하늘 · 나무 · 풀 · 동물 · 깃발 · 공). 그림은 모두 코드로 만들어 더블클릭 실행에서도 됨 */
(function () {
'use strict';
const T = THREE, C = GolfCore, { clamp, lerp, rng, sstep } = C;
const col = h => new T.Color(h);

const LOOK = {
  alpine: { top: 0x1f6fc4, hor: 0xc4e2f2, sun: 0xfff0d0, sunI: 3.0, amb: 0xc4dcf4, gnd: 0x66794a, ambI: 1.3, dir: [.55, .62, .38], cloud: .46, cum: .56, fog: .00072,
    fw: 0x7fb050, gr: 0x93c463, ro: 0x639045, dp: 0x55823f, soil: 0x7a6546, rock: 0x8b8d88, sand: 0xf0e2bd, wat: 0x0f5560, mtn: 0x5d7d86, mh: 190, leafA: 0x3f6a4a, leafB: 0x5b8a50, bush: 0x86a34e,
    ridge: [.235, 0, 1], far: 0x4f7894, forest: 1, birch: [0x7fae4a, 0xa9c95a], shrub: [0x4f7d42, 0x79a552], flower: [0xffffff, 0x9b7bea, 0xffd84d, 0xf08bb8], air: [0xfffbe0, .030, .25, 90] },
  coast: { top: 0x1878cc, hor: 0xd0edf6, sun: 0xfff6e0, sunI: 3.1, amb: 0xd0e8f8, gnd: 0x7f8a5c, ambI: 1.3, dir: [-.6, .66, .3], cloud: .44, cum: .62, fog: .0007,
    fw: 0x84b554, gr: 0x98c866, ro: 0x93ad52, dp: 0x9fae56, soil: 0x9b845c, rock: 0x9a9286, sand: 0xfaeccb, wat: 0x0b6f8c, mtn: 0x7ba07e, mh: 60, leafA: 0x3f7a44, leafB: 0x68994a, bush: 0xb9b862,
    ridge: [.065, 0, 0], far: 0x5f9bb4, forest: .5, birch: [0xe58aa8, 0xf6c0d0], shrub: [0x4f8748, 0x7fae55], flower: [0xffd23f, 0xff8fab, 0xffffff, 0xff7a4d], air: [0xffffff, .024, .2, 60] },
  autumn: { top: 0x3d82c8, hor: 0xf6e0c0, sun: 0xffdca0, sunI: 3.1, amb: 0xe8dcda, gnd: 0x86683f, ambI: 1.2, dir: [.7, .42, .42], cloud: .42, cum: .50, fog: .0008,
    fw: 0x8dab4c, gr: 0x9dbd5e, ro: 0x94913d, dp: 0x9c8640, soil: 0x7f5c3a, rock: 0x90806f, sand: 0xf2e2b8, wat: 0x1c5a66, mtn: 0xa87a4c, mh: 130, leafA: 0xd0502a, leafB: 0xeaa336, bush: 0xc68f42,
    ridge: [.165, 0, .2], far: 0x8a7a94, forest: 1, birch: [0xf2c63a, 0xf7dc6a], shrub: [0xb8542f, 0xd9963c], flower: [0xf59ac0, 0xffffff, 0xd8508f, 0xffc94d], air: [0xe07a35, .11, 1.3, 110] },
  desert: { top: 0x2f86d0, hor: 0xffdcb4, sun: 0xffe2b0, sunI: 3.1, amb: 0xf0dcd0, gnd: 0xa87048, ambI: 1.2, dir: [-.62, .5, .45], cloud: .30, cum: .50, fog: .0006,
    fw: 0x86ac52, gr: 0x97bf64, ro: 0xb99a60, dp: 0xcc8a5e, soil: 0xc67a50, rock: 0xbd6a44, sand: 0xf8e6bc, wat: 0x126a70, mtn: 0xb8663f, mh: 150, leafA: 0x5f8f48, leafB: 0x78a04c, bush: 0xa3a862,
    ridge: [.185, 1, 0], far: 0xb4695a, forest: 0, birch: [0x93a04e, 0xb4b85e], shrub: [0x7f9252, 0xa8ad68], flower: [0xff9a3c, 0xd36fd0, 0xffe066, 0xff5f5f], air: [0xffe8c4, .028, .5, 90] },
};

/* ── 공용 잡음 그림(256, 이어 붙음) ── */
function noiseTex() {
  const N = 256, d = new Uint8Array(N * N * 4), r = rng(77), oct = [];
  for (let o = 0; o < 4; o++) { const layers = []; for (let k = 2; k < 8; k++) { const n = 1 << k, a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); layers.push([n, a]); } oct.push(layers); }
  const s = (L, u, v) => { const [n, a] = L, x = u * n, y = v * n, i = x | 0, j = y | 0, f = x - i, g = y - j, p = f * f * (3 - 2 * f), q = g * g * (3 - 2 * g), I = (i + 1) % n, J = (j + 1) % n; return lerp(lerp(a[j * n + i], a[j * n + I], p), lerp(a[J * n + i], a[J * n + I], p), q); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let c = 0; c < 4; c++) { let t = 0, w = .5, m = 0; for (const L of oct[c]) { t += w * s(L, i / N, j / N); m += w; w *= c === 3 ? .8 : .55; } d[(j * N + i) * 4 + c] = clamp((t / m - .5) * 1.7 + .5, 0, 1) * 255; }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); // 투명한 곳에 평균색을 채워 멀리서 검은 테두리가 생기지 않게 함
  const im = g.getImageData(0, 0, w, h), d = im.data, o = new Uint8Array(d.length); let m = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { m += d[i]; n++; } m /= n || 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, k = ((h - 1 - y) * w + x) * 4, a = d[i + 3] / 255; for (let c2 = 0; c2 < 3; c2++) o[k + c2] = d[i + c2] * a + m * (1 - a); o[k + 3] = d[i + 3]; }
  const t = new T.DataTexture(o, w, h, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
const shade = (r, a, b) => { const v = Math.round(a + r() * (b - a)); return `rgb(${v},${v},${v})`; };
const TEX = {
  leaf: () => canvasTex(256, 256, (g, w) => { const r = rng(5); g.fillStyle = 'rgba(150,150,150,0)'; for (let i = 0; i < 210; i++) { const a = r() * 6.28, d = Math.pow(r(), .6) * w * .4, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = shade(r, 130 + i * .35, 190 + i * .3); g.beginPath(); g.ellipse(0, 0, 13 + r() * 6, 6 + r() * 3, 0, 0, 6.3); g.fill(); g.restore(); } }),
  fir: () => canvasTex(256, 256, (g, w) => { const r = rng(9); g.lineCap = 'round'; const br = (x, y, a, L, n) => { for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * L * t, py = y + Math.sin(a) * L * t; for (const s of [-1, 1]) { const b = a + s * (.75 + r() * .4), l = (15 + r() * 9) * (1 - t * .55); g.strokeStyle = shade(r, 120, 235); g.lineWidth = 3.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); } } };
    for (let i = 0; i < 9; i++) { const y = 250 - i * 25; for (const s of [-1, 1]) br(128, y, -Math.PI / 2 + s * 1.0, 108 * (1 - i / 11), 17); } br(128, 254, -Math.PI / 2, 236, 38); }),
  frond: () => canvasTex(128, 512, (g, w, h) => { const r = rng(3); for (let i = 0; i < 74; i++) { const y = h - 8 - i * 6.6, l = 58 * Math.sin(Math.PI * (.12 + .86 * i / 74)); for (const s of [-1, 1]) { g.strokeStyle = shade(r, 140, 235); g.lineWidth = 5; g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + s * l * .6, y - 14, 64 + s * l, y - 6 - r() * 8); g.stroke(); } } g.strokeStyle = '#cfc'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, h); g.lineTo(64, 10); g.stroke(); }),
  flower: () => canvasTex(256, 256, (g, w) => { const r = rng(44), H = []; for (let i = 0; i < 34; i++) { const x = 128 + (r() - .5) * 120, tx = 128 + (r() - .5) * 226, ty = 22 + r() * 150; g.strokeStyle = `rgb(${84 + r() * 30 | 0},${140 + r() * 40 | 0},${60 + r() * 20 | 0})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 160, tx, ty); g.stroke(); if (i % 3) H.push([tx, ty]); } for (const [tx, ty] of H) { const R = 8 + r() * 5, n = 5, a0 = r() * 6; for (let k = 0; k < n; k++) { const a = a0 + k / n * 6.283; g.fillStyle = shade(r, 228, 255); g.beginPath(); g.ellipse(tx + Math.cos(a) * R * .6, ty + Math.sin(a) * R * .5, R * .55, R * .36, a, 0, 6.3); g.fill(); } g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(tx, ty, R * .28, 0, 6.3); g.fill(); } }),
  tuft: () => canvasTex(128, 128, (g, w) => { const r = rng(21); for (let i = 0; i < 46; i++) { const x = 64 + (r() - .5) * 60, tx = 64 + (r() - .5) * 120, ty = 6 + r() * 60; g.strokeStyle = shade(r, 135, 245); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x, 70, tx, ty); g.stroke(); } }),
};

/* ── 하늘 색 함수: 하늘과 물 반사가 함께 씀 ── */
const SKY = `uniform vec3 uTop,uHor,uSunC,uSunD,uRidge,uFar; uniform float uCloud,uCum,uTime; uniform sampler2D uNoise;
#define N0(p) textureLod(uNoise,p,0.)
float cumul(float az,float e){ return N0(vec2(az*4.+uTime*.00022,e*1.15)).r*.56+N0(vec2(az*11.+uTime*.0003,e*2.9+.37)).g*.30+N0(vec2(az*29.,e*7.3+.11)).b*.14; }
vec3 skyCol(vec3 d,float cl){ float h=max(d.y,0.); vec3 c=mix(uHor,uTop,1.-exp(-h*4.2)); float s=max(dot(d,uSunD),0.);
 c+=uSunC*(pow(s,6.)*.10+pow(s,60.)*.22);
 if(cl>.3&&d.y>.015){ vec2 p=d.xz/(d.y+.16)*.085+uTime*.0006; float n=texture2D(uNoise,p).r*.62+texture2D(uNoise,p*2.7+.3).g*.28+texture2D(uNoise,p*7.1).b*.1;
  float a=smoothstep(1.-uCloud,1.22-uCloud,n)*smoothstep(.12,.45,d.y); c=mix(c,vec3(1.),a*.55); }
 if(cl>.6&&d.y>.0){ float az=atan(d.z,d.x)*.159155, e=d.y; float th=1.02-uCum+e*.62; float n=cumul(az,e), up=cumul(az,e+.045);
  float a=smoothstep(th,th+.055,n)*smoothstep(.0,.05,e); float lit=clamp(.52+(n-up)*4.2+(n-th)*.7+dot(normalize(d.xz+1e-4),normalize(uSunD.xz))*.12,0.,1.);
  vec3 cc=mix(mix(uHor,uTop,.38)*.86,vec3(1.0,.995,.98)*1.10,smoothstep(.12,.82,lit)); c=mix(c,cc,a*(.97-.35*smoothstep(.12,.0,e))); }
 return c; }
/* 아주 먼 산줄기 세 겹(하늘에 그려서 부담이 없음). uRidge: 높이 · 탁상지형 · 눈 */
vec3 ridges(vec3 d,vec3 c){ if(uRidge.x<.001||d.y>.34||d.y<-.02) return c; float az=atan(d.z,d.x)*.159155;
 for(int k=0;k<3;k++){ float f=float(k), o=f*.29; 
  #define RH(z) (abs(N0(vec2((z)*(5.+f*2.)+o,.13+o)).r-.5)*-1.5+.75+(.5-abs(N0(vec2((z)*(17.+f*6.)+o,.53+o)).g-.5)*2.)*.34+(N0(vec2((z)*(47.+f*9.)+o,.71+o)).b-.5)*.16)
  float r0=RH(az), r1=RH(az+.0016); if(uRidge.y>.5){ float q=smoothstep(.55,.62,r0); r0=.34+q*.42+(r0-.5)*.18; r1=.34+smoothstep(.55,.62,r1)*.42+(r1-.5)*.18; }
  float H=uRidge.x*(1.-f*.27)*clamp(r0-.12,0.,1.3); float m=smoothstep(H,H-.0016,d.y); if(m<=0.) continue;
  float sl=clamp((r1-r0)*9.+.5+(N0(vec2(az*61.+o,d.y*9.)).r-.5)*.5,0.,1.); vec3 b=uFar*mix(.62,1.12,sl); if(uRidge.y>.5) b*=.93+.14*step(.5,fract(d.y*70.+r0*.6));
  float sn=uRidge.z*smoothstep(uRidge.x*.36,uRidge.x*.55,d.y+(N0(vec2(az*37.,d.y*6.)).g-.5)*.05); b=mix(b,vec3(.80,.87,.95)*mix(.78,1.12,sl),sn);
  float hz=(.50-f*.15)+.26*(1.-d.y/max(H,.01)); c=mix(c,mix(b,uHor,clamp(hz,0.,.93)),m); } return c; }`;

/* ── 땅 색 함수: 지형과 풀잎이 함께 씀 ── */
const GROUND = `uniform sampler2D uMask,uNoise,uHgt; uniform vec4 uRect; uniform vec3 cFw,cGr,cRo,cDp,cSoil,cRock,cSand; uniform float uRot,uDesert;
vec4 maskAt(vec2 p){ return texture2D(uMask,(p-uRect.xy+.5)/(uRect.zw+1.)); }
float sd(float v){ return (v-.5)*16.; }
vec3 groundCol(vec2 p,vec4 m,float slope){
 vec4 n1=texture2D(uNoise,p*.011), n2=texture2D(uNoise,p*.083), n3=texture2D(uNoise,p*.61);
 float fw=sd(m.r)+(n3.r-.5)*.5, gr=sd(m.g), bk=sd(m.b)+(n3.g-.5)*.5;
 vec3 ro=mix(cRo,cDp,smoothstep(.38,.7,n1.r)); ro=mix(ro,cSoil,smoothstep(.62,.84,n2.g+slope*.5)*(.16+uDesert*.34)); ro*=.86+.28*n2.b; ro*=.90+.20*n3.b;
 float ca=cos(uRot),sa=sin(uRot); vec2 q=vec2(p.x*ca-p.y*sa,p.x*sa+p.y*ca);
 float st=smoothstep(-.12,.12,sin(q.x*.63)), st2=smoothstep(-.12,.12,sin(q.y*.63));
 vec3 f=cFw*(.9+.15*st+.05*st2)*(.94+.12*n2.b)*(.96+.08*n3.b);
 float g1=smoothstep(-.1,.1,sin(q.x*1.9)); vec3 g=cGr*(.95+.09*g1)*(.96+.08*n2.r);
 vec3 c=mix(ro,f,smoothstep(-.25,.25,fw)); c=mix(c,cFw*.9*(.92+.16*n3.b),smoothstep(-2.4,-2.1,gr)); c=mix(c,g,smoothstep(-.08,.08,gr));
 float r1=smoothstep(.42,.72,slope+(n2.r-.5)*.25); c=mix(c,cRock*(.68+.6*n2.g)*(.85+.3*n3.r),r1);
 vec3 s=cSand*(.9+.13*n3.b+.05*sin((p.x+n2.r*3.)*22.)); c=mix(c,cSoil*.62,smoothstep(-.42,-.12,bk)); c=mix(c,s,smoothstep(-.12,.02,bk));
 return c*(1.-m.a*.62); }`;

class World {
  constructor(canvas, low) {
    this.low = low;
    const R = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.6 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1, .12, 3800);
    this.noise = noiseTex(); this.tex = {}; for (const k in TEX) this.tex[k] = TEX[k]();
    const u = this.u = { uTime: { value: 0 }, uTop: { value: col(0) }, uHor: { value: col(0) }, uSunC: { value: col(0) }, uSunD: { value: new T.Vector3(0, 1, 0) }, uCloud: { value: .5 }, uCum: { value: .5 }, uRidge: { value: new T.Vector3() }, uFar: { value: col(0) }, uAirC: { value: col(0) }, uAir: { value: new T.Vector4() }, uNoise: { value: this.noise },
      uMask: { value: null }, uHgt: { value: null }, uRect: { value: new T.Vector4() }, uRot: { value: .4 }, uDesert: { value: 0 }, uGrid: { value: 0 }, uGridC: { value: new T.Vector3() }, uWat: { value: col(0) },
      cFw: { value: col(0) }, cGr: { value: col(0) }, cRo: { value: col(0) }, cDp: { value: col(0) }, cSoil: { value: col(0) }, cRock: { value: col(0) }, cSand: { value: col(0) }, uWind: { value: new T.Vector2() }, uC: { value: new T.Vector3() } };
    this.hemi = new T.HemisphereLight(0xffffff, 0x555555, 1); this.sun = new T.DirectionalLight(0xffffff, 3);
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); s.camera.near = 1; s.camera.far = 420; s.bias = -.0006; s.normalBias = .06; s.radius = 3;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    // 하늘
    this.sky = new T.Mesh(new T.SphereGeometry(3000, 32, 20), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: SKY + 'varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d,1.); c+=uSunC*smoothstep(.99965,.9998,dot(d,uSunD))*6.; c=ridges(d,c); gl_FragColor=vec4(c,1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.mkAir(); this.mkWater(); this.mkMats(); this.mkGrass(); this.mkProps(); this.mkFx();
    this.holeG = new T.Group(); this.scene.add(this.holeG);
  }
  /* 공중에 떠다니는 것(꽃가루 · 낙엽 · 먼지). 카메라 둘레를 돌며 자리는 셰이더가 정함 */
  mkAir() {
    const N = 120, g = new T.InstancedBufferGeometry(), q = [], r = rng(61); g.setAttribute('position', new T.Float32BufferAttribute([-1, -.55, 0, 1, -.55, 0, 1, .55, 0, -1, .55, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < N; i++) q.push(r(), r(), r(), r()); g.setAttribute('aO', new T.InstancedBufferAttribute(new Float32Array(q), 4)); g.instanceCount = N;
    this.air = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `attribute vec4 aO; varying vec2 vU; varying float vA; varying float vK; uniform float uTime; uniform vec2 uWind; uniform vec3 uC; uniform vec4 uAir;
       void main(){ const vec3 B=vec3(34.,9.,34.); vec3 v=vec3(uWind.x*.55,-uAir.y*(.5+aO.w),uWind.y*.55); vec3 c=vec3(uC.x,cameraPosition.y+1.,uC.y); vec3 p=aO.xyz*B+v*uTime+vec3(sin(uTime*.9+aO.w*40.),sin(uTime*.6+aO.x*30.)*.4,cos(uTime*.8+aO.y*30.))*.7; p=mod(p-c,B)-B*.5+c;
        vU=position.xy; vK=aO.w; float a=uTime*(1.+aO.w*2.)+aO.x*20., b=uTime*(.7+aO.y)+aO.z*20.; vec3 q=vec3(position.xy,0.)*uAir.x*(.6+.8*aO.z); float leaf=step(.05,uAir.x);
        vec4 m=viewMatrix*vec4(p,1.); vec3 l=q; l.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*l.yz; l.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*l.xz; q.y*=1.8; m.xyz+=mix(q,mat3(viewMatrix)*l,leaf); vA=smoothstep(17.,10.,length(p.xz-c.xz))*smoothstep(1.,2.5,-m.z)*mix(.75,1.,leaf); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying float vA; varying float vK; uniform vec3 uAirC; uniform vec4 uAir; void main(){ float leaf=step(.05,uAir.x); float d=length(vec2(vU.x,vU.y/.55)); float s=mix(smoothstep(1.,.0,d),step(abs(vU.y)/.55,1.-pow(abs(vU.x),1.6)),leaf); if(s*vA<.02) discard; vec3 c=uAirC*mix(1.,.7+.7*vK,leaf); c=mix(c,vec3(c.r,c.g*1.6,c.b),leaf*step(.6,vK)); gl_FragColor=vec4(c,s*vA); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }));
    this.air.frustumCulled = false; this.air.renderOrder = 3; this.scene.add(this.air);
  }
  mkWater() {
    const g = new T.PlaneGeometry(6000, 6000); g.rotateX(-Math.PI / 2);
    this.water = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: SKY + `varying vec3 vW; uniform sampler2D uHgt; uniform vec4 uRect; uniform vec3 uWat;
       void main(){ vec2 p=vW.xz; vec3 V=cameraPosition-vW; float D=length(V); V/=D; float far=clamp(D/260.,0.,1.);
        vec2 a=texture2D(uNoise,p*.045+uTime*vec2(.011,.007)).rg+texture2D(uNoise,p*.16-uTime*vec2(.017,.012)).gb*.6+texture2D(uNoise,p*.017+uTime*.003).br*.8-1.2;
        vec3 n=normalize(vec3(a.x*mix(.16,.07,far),1.,a.y*mix(.16,.07,far)));
        vec2 q=(p-uRect.xy)/uRect.zw; float inside=step(0.,min(min(q.x,q.y),min(1.-q.x,1.-q.y))); float h=mix(-7.,texture2D(uHgt,(p-uRect.xy+1.)/(uRect.zw+2.)).r,inside); float dep=max(-h,0.);
        float F=.03+.9*pow(1.-max(dot(n,V),0.),5.); vec3 r=reflect(-V,n); r.y=abs(r.y);
        vec3 body=mix(uWat*3.1+vec3(.03,.07,.06),uWat*1.15,1.-exp(-dep*.75)); vec3 c=mix(body,skyCol(r,.5),F); c+=uSunC*pow(max(dot(r,uSunD),0.),320.)*3.; c+=uSunC*step(.93,texture2D(uNoise,p*1.3+uTime*.05).g)*step(.60,texture2D(uNoise,p*.9-uTime*.04).b)*pow(max(dot(r,uSunD),0.),6.)*(1.-far)*1.6;
        float fo=smoothstep(.55,.0,dep)*smoothstep(.42,.62,texture2D(uNoise,p*.22+uTime*.02).r+.22*sin(dep*9.-uTime*1.6)); c=mix(c,vec3(.95),fo*.55);
        float al=clamp(1.-exp(-dep*3.2)+F,0.,1.); float fg=1.-exp(-D*D*1.1e-6); c=mix(c,uHor,fg); gl_FragColor=vec4(c,max(al,fg)); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` }));
    this.water.renderOrder = 2; this.scene.add(this.water);
  }
  mkMats() {
    const u = this.u, wp = s => s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz; vWn=normal;');
    this.mGround = new T.MeshLambertMaterial({ color: 0xffffff });
    this.mGround.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = wp(s);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform float uGrid,uTime; uniform vec3 uGridC;\n' + GROUND)
        .replace('#include <color_fragment>', `vec4 mk=maskAt(vWp.xz); float slp=1.-clamp(normalize(vWn).y,0.,1.); vec3 gc=groundCol(vWp.xz,mk,slp*3.2);
          gc*=mix(.55,1.,smoothstep(-.1,.5,vWp.y)); diffuseColor.rgb=gc;`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          { float dd=length(vViewPosition); vec2 e=vec2(.35,0.); float k=.34*smoothstep(70.,8.,dd)*(1.-smoothstep(-.3,.1,sd(mk.g))*.85)*(1.-.6*smoothstep(-.2,.1,sd(mk.b))); float a0=texture2D(uNoise,vWp.xz*.31).a; vec2 gd=vec2(texture2D(uNoise,(vWp.xz+e)*.31).a-a0,texture2D(uNoise,(vWp.xz+e.yx)*.31).a-a0); normal=normalize(normal-(viewMatrix*vec4(gd.x,0.,gd.y,0.)).xyz*k*2.2); }`)
        .replace('#include <opaque_fragment>', `if(uGrid>.01){ float ed=smoothstep(-.6,.2,sd(mk.g))*smoothstep(uGridC.z,uGridC.z*.6,length(vWp.xz-uGridC.xy))*uGrid; vec2 p=vWp.xz, fw2=fwidth(p)*1.1+.004, f=abs(fract(p-.5)-.5);
            float lx=1.-smoothstep(0.,fw2.x*1.6,f.x), lz=1.-smoothstep(0.,fw2.y*1.6,f.y); vec2 c0=floor(p)+.5;
            #define HG(o) texture2D(uHgt,(o-uRect.xy+1.)/(uRect.zw+2.)).r
            vec2 rx=vec2(floor(p.x+.5),c0.y), rz=vec2(c0.x,floor(p.y+.5));
            float gz=HG(rx+vec2(0.,1.))-HG(rx-vec2(0.,1.)), gx=HG(rz+vec2(1.,0.))-HG(rz-vec2(1.,0.));
            float bz=abs(fract(p.y+uTime*gz*6.)-.5), bx=abs(fract(p.x+uTime*gx*6.)-.5); vec2 th=max(vec2(.07),fw2*1.6);
            float dz=(1.-smoothstep(.7,1.,length(vec2(f.x,bz)/th)))*smoothstep(.006,.02,abs(gz)); float dx=(1.-smoothstep(.7,1.,length(vec2(bx,f.y)/th)))*smoothstep(.006,.02,abs(gx));
            outgoingLight=mix(outgoingLight,vec3(1.),ed*max(lx,lz)*.26); outgoingLight=mix(outgoingLight,vec3(1.,.93,.55),ed*max(dx,dz)*.95); }\n#include <opaque_fragment>`); };
    // 바깥 산
    this.mFar = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
    // 잎(양면 · 둥근 법선 · 바람)
    const leaf = (map, sway, inst) => { const m = new T.MeshLambertMaterial({ map, alphaTest: .42, side: T.DoubleSide, vertexColors: true });
      m.onBeforeCompile = s => { s.uniforms.uTime = u.uTime; s.uniforms.uWind = u.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform vec2 uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n #ifdef USE_INSTANCING\n { vec3 ip=instanceMatrix[3].xyz; float w=length(uWind)*.012+.012; float ph=uTime*1.7+ip.x*.35+ip.z*.27; float k=position.y*position.y*${sway.toFixed(4)}; transformed.xz+=(uWind*.02+vec2(sin(ph),cos(ph*.83))*w)*k; transformed.y+=sin(uTime*3.1+position.x*2.3+position.z*1.9+ip.x)*w*.8; }\n #endif`);
        s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec4 tx=texture2D(map,vMapUv); vec2 dd=fwidth(vMapUv)*256.; tx.a*=1.+max(0.,log2(max(dd.x,dd.y)))*.32; diffuseColor*=tx;`)
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.indirectDiffuse+=diffuseColor.rgb*.10;'); }; return m; };
    this.mLeaf = leaf(this.tex.leaf, .035); this.mFir = leaf(this.tex.fir, .012); this.mFrond = leaf(this.tex.frond, .02); this.mTuft = leaf(this.tex.tuft, .5); this.mFlower = leaf(this.tex.flower, .5); { const f = this.mFlower.onBeforeCompile; this.mFlower.alphaTest = .34; this.mFlower.customProgramCacheKey = () => 'flower'; this.mFlower.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('*.32; diffuseColor*=tx;', '*.12; diffuseColor*=tx;').replace('#include <color_fragment>', 'vec3 tr=tx.rgb; #include <color_fragment>\n if(tr.g>tr.r*1.18||tr.b<tr.r*.55) diffuseColor.rgb=tr*tr*.75;').replace('vec3 tr=tx.rgb; #include', 'vec3 tr=tx.rgb;\n#include'); }; }
    this.mBark = new T.MeshLambertMaterial({ vertexColors: true }); this.mRock = new T.MeshLambertMaterial({ color: 0xffffff });
  }
  /* 카메라 둘레에만 있는 풀잎: 자리는 셰이더가 정함 */
  mkGrass() {
    const N = this.low ? 11000 : 34000, A = this.low ? 30 : 46, r = rng(4), g = new T.InstancedBufferGeometry(), p = [], q = [];
    for (let b = 0; b < 3; b++) { const a = b * 2.1, w = .014, ox = Math.cos(a * 2.3) * .035, oz = Math.sin(a * 1.7) * .035, l = .7 + b * .15; p.push(ox - Math.cos(a) * w, 0, oz - Math.sin(a) * w, ox + Math.cos(a) * w, 0, oz + Math.sin(a) * w, ox + Math.cos(a + 1.5) * .05, l, oz + Math.sin(a + 1.5) * .05); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); for (let i = 0; i < N; i++) q.push(r() * A, r() * A, r(), r()); g.setAttribute('aO', new T.InstancedBufferAttribute(new Float32Array(q), 4)); g.instanceCount = N;
    const m = new T.MeshLambertMaterial({ side: T.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aO; varying vec3 vC; uniform float uTime; uniform vec2 uWind; uniform vec3 uC;\n' + GROUND)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
        .replace('#include <begin_vertex>', `const float A=${A.toFixed(1)}; vec2 o=mod(aO.xy-uC.xy,A)-A*.5+uC.xy; vec4 mk=maskAt(o); float fw=sd(mk.r), gr=sd(mk.g), bk=sd(mk.b);
          float hh=mix(.045,.17+.17*texture2D(uNoise,o*.05).r,smoothstep(.2,-1.6,fw)); hh=mix(hh,.40+.3*texture2D(uNoise,o*.021).g,smoothstep(-6.,-7.9,fw)); hh*=smoothstep(.0,-.5,gr)*smoothstep(-.1,-.45,bk);
          float y=texture2D(uHgt,(o-uRect.xy+1.)/(uRect.zw+2.)).r; hh*=step(.12,y); float ed=length(o-uC.xy)/(A*.5); hh*=smoothstep(1.,.72,ed)*(.65+.7*aO.z); if(uDesert>.5) hh*=mix(1.,step(.5,texture2D(uNoise,o*.07).b),smoothstep(-2.,-5.,fw));
          float ca=cos(aO.w*6.28),sa=sin(aO.w*6.28); vec3 v=position; v.xz=mat2(ca,sa,-sa,ca)*v.xz; float wd=min(1.6,1.+ed); v.xz*=mix(1.,wd,step(v.y,.01)); v.y*=hh; v.xz*=mix(1.,hh*3.2,step(.01,v.y));
          float ph=uTime*2.3+o.x*.7+o.y*.5; v.xz+=(uWind*.03+vec2(sin(ph),cos(ph*1.1))*.05*(1.+length(uWind)*.15))*v.y; vec3 transformed=vec3(o.x+v.x,y+v.y,o.y+v.z); vec2 wn=normalize(uWind+vec2(.01,.004)); float gw=texture2D(uNoise,o*.022-wn*uTime*.035).r; gw=smoothstep(.48,.78,gw)*min(1.,.35+length(uWind)*.14); transformed.xz+=wn*gw*v.y*.55; vC=(1.+gw*.30*step(.01,position.y))*groundCol(o,mk,0.)*mix(.74,1.34,step(.01,position.y))*(.88+.24*aO.z); if(hh<.004) transformed=vec3(0.,-90.,0.);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb=vC;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
    this.grass = new T.Mesh(g, m); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.scene.add(this.grass);
  }
  mkProps() {
    const L = o => new T.MeshLambertMaterial(o);
    this.ball = new T.Mesh(new T.SphereGeometry(1, 20, 14), new T.MeshStandardMaterial({ color: 0xffffff, roughness: .35, emissive: 0x555555 })); this.ball.castShadow = true; this.scene.add(this.ball);
    const f = this.flag = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(.013, .013, 2.15, 8), L({ color: 0xf6f3e8 })); pole.position.y = 1.07; pole.castShadow = true;
    const fg = this.flagG = new T.PlaneGeometry(.62, .42, 10, 3); fg.translate(.31, 0, 0); this.flagP = fg.attributes.position.array.slice(); this.cloth = new T.Mesh(fg, L({ color: 0xd9432a, side: T.DoubleSide, emissive: 0x3a0c04 })); this.cloth.position.y = 1.92; this.cloth.castShadow = true;
    const cup = new T.Mesh(new T.CircleGeometry(.075, 28), new T.MeshBasicMaterial({ color: 0x0c0f0c, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })), rim = new T.Mesh(new T.RingGeometry(.073, .083, 28), new T.MeshBasicMaterial({ color: 0xf4f1e6, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -9 }));
    cup.rotation.x = rim.rotation.x = -Math.PI / 2; cup.position.y = .012; rim.position.y = .013; this.cup = new T.Group(); this.cup.add(cup, rim); f.add(pole, this.cloth); this.scene.add(f, this.cup);
    this.tees = new T.Group(); for (const s of [-1, 1]) { const m = new T.Mesh(new T.SphereGeometry(.09, 14, 10), L({ color: 0xd9432a })); m.position.set(s * 2.2, .07, 0); m.castShadow = true; this.tees.add(m); } this.scene.add(this.tees);
    this.aim = new Ribbon(90, 0xffffff, .9); this.trail = new Ribbon(260, 0xfff3c4, .75); this.scene.add(this.aim.mesh, this.trail.mesh);
    this.dots = new Dots(90); this.scene.add(this.dots.mesh);
    /* 착지 표적: 바닥에 눕힌 과녁(두 겹 고리 + 십자 + 가운데 점) */
    this.ring = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: col(0xe8472c) } }, vertexShader: 'varying vec2 vU; void main(){ vU=(uv-.5)*2.4; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying vec2 vU; float b(float d,float w){ return 1.-smoothstep(w,w+.05,abs(d)); } void main(){ float d=length(vU), x=min(abs(vU.x),abs(vU.y)), k=step(.72,d)*step(d,1.14); float w=max(max(b(d-.9,.13),b(d-.45,.1)),max(1.-smoothstep(.2,.25,d),b(x,.1)*k)), r=max(max(b(d-.9,.07),b(d-.45,.045)),max(1.-smoothstep(.13,.18,d),b(x,.045)*k)); if(w<.02) discard; gl_FragColor=vec4(mix(vec3(1.),c,r),w*.95); }' })); this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 6; this.scene.add(this.ring);
    this.golfer = new GolfGolfer({ line: true, shadow: true }); this.scene.add(this.golfer.g);
    // 새 · 오리 · 사슴
    this.birds = []; const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.22, .75, .05, .1, 0, 0, .2], 3)); bg.computeVertexNormals(); const bm = new T.MeshBasicMaterial({ color: 0x39423f, side: T.DoubleSide });
    for (let i = 0; i < 9; i++) { const g = new T.Group(), a = new T.Mesh(bg, bm), b = new T.Mesh(bg, bm); b.scale.x = -1; g.add(a, b); this.scene.add(g); this.birds.push({ g, a, b, i }); }
    this.ducks = []; for (let i = 0; i < 4; i++) { const g = new T.Group(), w = i % 2, bd = new T.Mesh(new T.SphereGeometry(.2, 14, 10), L({ color: w ? 0xece7da : 0x7b6a55 })); bd.scale.set(.8, .62, 1.35); const hd = new T.Mesh(new T.SphereGeometry(.09, 12, 9), L({ color: w ? 0xece7da : 0x23553b })); hd.position.set(0, .22, .2); const bk = new T.Mesh(new T.ConeGeometry(.035, .1, 6), L({ color: 0xe0a02c })); bk.rotation.x = 1.57; bk.position.set(0, .21, .31); g.add(bd, hd, bk); this.scene.add(g); this.ducks.push({ g, i, fly: 0, a: i * 1.5 }); }
    this.deer = []; for (let i = 0; i < 4; i++) { const d = mkDeer(i === 0); this.scene.add(d.g); this.deer.push(d); }
  }
  mkFx() { const N = 160, g = new T.BufferGeometry(); this.fx = { p: new Float32Array(N * 3), c: new Float32Array(N * 3), s: new Float32Array(N), v: [], i: 0, N }; for (let i = 0; i < N; i++) this.fx.v.push({ l: 0 });
    g.setAttribute('position', new T.BufferAttribute(this.fx.p, 3)); g.setAttribute('color', new T.BufferAttribute(this.fx.c, 3)); g.setAttribute('aS', new T.BufferAttribute(this.fx.s, 1));
    this.fx.m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } }, vertexShader: 'attribute vec3 color; attribute float aS; varying vec3 vC; uniform float uH; void main(){ vC=color; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(40.,max(aS*uH/-m.z,aS>0.?2.:0.)); }', fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(vC,smoothstep(.5,.3,d)); }' })); this.fx.m.frustumCulled = false; this.fx.m.renderOrder = 5; this.scene.add(this.fx.m); }
  burst(x, y, z, kind) { const K = { sand: [34, 0xe9d8ac, 3.4, .05], splash: [46, 0xe8f4f6, 5, .06], turf: [12, 0x4f7a2f, 2.6, .035], leaf: [16, 0x6f8f3a, 1.8, .06], cup: [40, 0xffd66b, 3, .035] }[kind], c = col(K[1]), F = this.fx;
    for (let k = 0; k < K[0]; k++) { const i = F.i = (F.i + 1) % F.N, a = Math.random() * 6.28, s = Math.random(); F.p.set([x, y, z], i * 3); const q = .8 + Math.random() * .35; F.c.set([c.r * q, c.g * q, c.b * q], i * 3); F.s[i] = K[3] * (.6 + Math.random()); F.v[i] = { x: Math.cos(a) * s * K[2] * .5, y: K[2] * (.35 + Math.random() * .65), z: Math.sin(a) * s * K[2] * .5, l: .6 + Math.random() * .7 }; } }

  /* ── 홀 바꾸기 ── */
  setHole(h) {
    this.hole = h; const id = C.THEMES[h.theme].id, K = this.K = LOOK[id], u = this.u, G = this.holeG;
    G.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); G.clear(); if (u.uMask.value) { u.uMask.value.dispose(); u.uHgt.value.dispose(); }
    u.uTop.value.set(K.top); u.uHor.value.set(K.hor); u.uSunC.value.set(K.sun); u.uSunD.value.set(...K.dir).normalize(); u.uCloud.value = K.cloud; u.uCum.value = K.cum; u.uRidge.value.set(...K.ridge); u.uFar.value.set(K.far); u.uAirC.value.set(K.air[0]); u.uAir.value.set(K.air[1], K.air[2], 0, 0); this.air.geometry.instanceCount = this.low ? K.air[3] >> 1 : K.air[3]; u.uWat.value.set(K.wat);
    for (const [a, b] of [['cFw', 'fw'], ['cGr', 'gr'], ['cRo', 'ro'], ['cDp', 'dp'], ['cSoil', 'soil'], ['cRock', 'rock'], ['cSand', 'sand']]) u[a].value.set(K[b]);
    u.uDesert.value = id === 'desert' ? 1 : 0; u.uRot.value = (h.seed % 100) / 60; u.uWind.value.set(h.wind.x, h.wind.z); u.uRect.value.set(h.ox, h.minZ, C.W, h.maxZ - h.minZ);
    this.scene.fog = new T.FogExp2(K.hor, K.fog); this.hemi.color.set(K.amb); this.hemi.groundColor.set(K.gnd); this.hemi.intensity = K.ambI; this.sun.color.set(K.sun); this.sun.intensity = K.sunI;
    // 표면 그림
    const { mx1, mz1 } = h, md = new Uint8Array(mx1 * mz1 * 4), en = v => clamp(v / 16 + .5, 0, 1) * 255; const sh = new Float32Array(mx1 * mz1);
    h.trees.forEach(t => { const q = C.treeShape(h.theme, t), R = Math.max(1.2, q.r * 1.25), I = Math.ceil(R); for (let b = -I; b <= I; b++) for (let a = -I; a <= I; a++) { const i = Math.round(t.x - h.ox) + a, j = Math.round(t.z - h.minZ) + b; if (i < 0 || j < 0 || i >= mx1 || j >= mz1) continue; const k = j * mx1 + i; sh[k] = Math.max(sh[k], .75 * (1 - Math.hypot(a, b) / (R + .5))); } });
    for (let k = 0; k < mx1 * mz1; k++) { md[k * 4] = en(h.FW[k]); md[k * 4 + 1] = en(h.GR[k]); md[k * 4 + 2] = en(h.BK[k]); md[k * 4 + 3] = clamp(sh[k], 0, 1) * 255; }
    const mt = new T.DataTexture(md, mx1, mz1, T.RGBAFormat); mt.magFilter = mt.minFilter = T.LinearFilter; mt.needsUpdate = true; u.uMask.value = mt;
    const hd = new Uint16Array(h.nx * h.nz); for (let k = 0; k < hd.length; k++) hd[k] = T.DataUtils.toHalfFloat(h.H[k]); const ht = new T.DataTexture(hd, h.nx, h.nz, T.RedFormat, T.HalfFloatType); ht.magFilter = ht.minFilter = T.LinearFilter; ht.needsUpdate = true; u.uHgt.value = ht;
    // 지형
    const { nx, nz, H } = h, P = new Float32Array(nx * nz * 3), Nn = new Float32Array(nx * nz * 3), ix = new Uint32Array((nx - 1) * (nz - 1) * 6); let c = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, o = k * 3, l = H[k - (i ? 1 : 0)], r = H[k + (i < nx - 1 ? 1 : 0)], a = H[k - (j ? nx : 0)], b = H[k + (j < nz - 1 ? nx : 0)], X = (l - r) / 4, Z = (a - b) / 4, q = Math.hypot(X, 1, Z); P[o] = h.ox + i * 2; P[o + 1] = H[k]; P[o + 2] = h.minZ + j * 2; Nn[o] = X / q; Nn[o + 1] = 1 / q; Nn[o + 2] = Z / q;
      if (i < nx - 1 && j < nz - 1) { ix[c++] = k; ix[c++] = k + nx; ix[c++] = k + 1; ix[c++] = k + 1; ix[c++] = k + nx; ix[c++] = k + nx + 1; } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3)); g.setIndex(new T.BufferAttribute(ix, 1));
    const land = new T.Mesh(g, this.mGround); land.receiveShadow = true; G.add(land); this.mkFar(h, K, G); this.mkTrees(h, K, G, id);
    // 핀 · 티
    this.flag.position.set(h.pin.x, h.pin.y, h.pin.z); this.flag.rotation.y = -Math.atan2(h.wind.z, h.wind.x); const n = h.grad(h.pin.x, h.pin.z, [0, 0]); this.cup.position.copy(this.flag.position); this.cup.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-n[0], 1, -n[1]).normalize());
    this.tees.position.set(h.tee.x, h.height(h.tee.x, h.tee.z), h.tee.z); const d0 = h.at(10); this.tees.rotation.y = Math.atan2(-d0.dx, -d0.dz);
    // 동물
    const r = rng(h.seed + 9), pond = h.ponds[0]; this.ducks.forEach(d => { d.g.visible = !!pond; d.fly = 0; d.a = r() * 6.28; });
    this.deer.forEach((d, i) => { d.g.visible = false; if (id === 'desert') return; for (let k = 0; k < 40; k++) { const s = h.len * (.3 + r() * .6), p = h.at(s), o = (r() < .5 ? -1 : 1) * (h.wBase + 5 + r() * 9), x = p.x - p.dz * o, z = p.z + p.dx * o; if (h.surface(x, z) !== 'rough' || h.trees.some(t => Math.hypot(t.x - x, t.z - z) < 3)) continue; d.x = x; d.z = z; d.yaw = r() * 6.28; d.flee = 0; d.ph = r() * 9; d.g.visible = true; break; } });
    this.trail.set([]); this.aim.set([]); this.dots.set([]); this.ring.visible = false;
  }
  mkFar(h, K, G) {
    const n = C.makeNoise(h.seed ^ 99), cz = (h.minZ + h.maxZ) / 2, hz = (h.maxZ - h.minZ) / 2, per = [], st = 10; const xs = C.W / 2;
    for (let x = -xs; x < xs; x += st) per.push([x, h.minZ]); for (let z = h.minZ; z < h.maxZ; z += st) per.push([xs, z]); for (let x = xs; x > -xs; x -= st) per.push([x, h.maxZ]); for (let z = h.maxZ; z > h.minZ; z -= st) per.push([-xs, z]); per.push(per[0]);
    const fs = []; for (let k = 0; k < 24; k++) fs.push(1 + 4.6 * Math.pow(k / 23, 1.9)); const P = [], Cc = [], ix = [], m = per.length, a = col(K.dp).lerp(col(K.ro), .4).multiplyScalar(.92), b = col(K.mtn), sn = col(0xf2f6fb), rk = col(K.rock), q = new T.Color(), mesa = K === LOOK.desert;
    const ridge = (x, z) => { let t = 0, w = .6, f = .0021; for (let o = 0; o < 4; o++) { const v = 1 - Math.abs(n(x * f + o * 17, z * f + o * 9)) * 1.5; t += w * Math.max(0, v) * Math.max(0, v); f *= 2.15; w *= .46; } return t; };
    fs.forEach((f, j) => per.forEach(([x, z], i) => { const X = x * f * (1 + .25 * Math.min(1, j / 3)), Z = cz + (z - cz) * f, e = h.height(clamp(x, -xs + 1, xs - 1), clamp(z, h.minZ + 1, h.maxZ - 1)), t = sstep(1, 3.4, f);
      let rg = ridge(X, Z), y = K.mh * (.10 + .90 * t) * Math.max(0, rg - .12) * (.8 + .5 * n(X * .001, Z * .001)) + 9 * n(X * .02, Z * .02); if (mesa) { const c = y / K.mh; y = K.mh * lerp(c, .22 + .34 * sstep(.36, .44, c) + .2 * sstep(.66, .72, c), sstep(.2, .34, c) * t); } if (j === fs.length - 1) y *= .3;
      if (h.seaSide) { const w = 1 - sstep(-40, 90, x * h.seaSide); y = lerp(-9, y, w); if (e < 0) y = -9; }
      P.push(X, lerp(e, y, sstep(1, 1.6, f)), Z); if (j && i) { const k = j * m + i; ix.push(k - m - 1, k - 1, k - m, k - m, k - 1, k); } }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) { if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); const X = P[i * 3], y = P[i * 3 + 1], Z = P[i * 3 + 2], sl = 1 - N.getY(i), v = .9 + .22 * n(X * .03, Z * .03);
      q.copy(a).lerp(b, sstep(15, 90, y)).lerp(rk, sstep(.16, .42, sl) * (mesa ? .55 : .8)); if (mesa) q.multiplyScalar(.9 + .16 * (Math.floor(y / 9) % 2)); if (K === LOOK.alpine) q.lerp(sn, sstep(62, 104, y + 22 * n(X * .02, Z * .02) - sl * 40)); Cc.push(q.r * v, q.g * v, q.b * v); }
    g.setAttribute('color', new T.Float32BufferAttribute(Cc, 3));
    /* 코스 밖 숲: 산기슭에 단순한 나무를 심음 */
    if (K.forest) { const r = rng(h.seed + 71), L = [], max = (this.low ? 420 : 1100) * K.forest; for (let k = 0; k < max * 4 && L.length < max; k++) { const j = 1 + (r() * 11 | 0), i = r() * (m - 1) | 0, u = r(), w = r(), A = j * m + i, o = [A, A + 1, A + m, A + m + 1], W = [(1 - u) * (1 - w), u * (1 - w), (1 - u) * w, u * w]; let x = 0, y = 0, z = 0; o.forEach((c, t) => { x += P[c * 3] * W[t]; y += P[c * 3 + 1] * W[t]; z += P[c * 3 + 2] * W[t]; }); if (y < 1.5 || y > 85 || 1 - N.getY(A) > .34 || n(x * .012, z * .012) < -.15 - .3 * r()) continue; L.push([x, y, z, .8 + r() * .7, r()]); }
      const fg = this['geoFar' + (K === LOOK.alpine ? 0 : 1)] || (this['geoFar' + (K === LOOK.alpine ? 0 : 1)] = (() => { const c = K === LOOK.alpine ? T.mergeGeometries([[2.6, 5, 3.6], [2.0, 4.4, 6.4], [1.3, 3.8, 9]].map(([R, H, y]) => { const c = new T.ConeGeometry(R, H, 6, 1); c.translate(0, y, 0); return c; })) : (() => { const c = new T.IcosahedronGeometry(3.4, 1), p = c.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * .92 + 5.2); c.computeVertexNormals(); return c; })(); c.userData = { keep: 1 }; return c; })());
      if (L.length) { const im = new T.InstancedMesh(fg, this.mFarTree || (this.mFarTree = new T.MeshLambertMaterial({ color: 0xffffff })), L.length), M = new T.Matrix4(), Q = new T.Quaternion(), A = col(K.leafA), B = col(K.leafB), C2 = col(K.birch[0]); im.userData.keep = 1; im.frustumCulled = false; L.forEach(([x, y, z, sc, c], i) => { Q.setFromAxisAngle(new T.Vector3(0, 1, 0), c * 6.28); M.compose(new T.Vector3(x, y - .4, z), Q, new T.Vector3(sc, sc * (.85 + c * .4), sc)); im.setMatrixAt(i, M); im.setColorAt(i, q.copy(A).lerp(B, c).lerp(C2, K === LOOK.autumn && c > .7 ? .8 : 0).multiplyScalar(.80 + .25 * ((c * 7) % 1))); }); G.add(im); } }
    this.mFar.side = T.DoubleSide; const me = new T.Mesh(g, this.mFar); G.add(me); this.mFar.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
  }
  mkTrees(h, K, G, id) {
    const key = 'geo_' + id, r = rng(31); let geo = this[key];
    if (!geo) { geo = this[key] = treeGeos(id); geo.forEach(k => k.parts.forEach(p => p.g.userData = { keep: 1 })); }
    const M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), V = new T.Vector3(), S = new T.Vector3(), a = col(K.leafA), b = col(K.leafB), alt = col(K.birch[1]), q = new T.Color(), add = (g, mat, list, cb, sh) => { if (!list.length) return; const im = new T.InstancedMesh(g, mat, list.length); im.userData.keep = 1; list.forEach((t, i) => { cb(t, i, im); }); im.castShadow = sh !== false; im.receiveShadow = true; im.frustumCulled = false; G.add(im); };
    geo.forEach((k, gi) => { const list = h.trees.filter(t => k.test(t)); k.parts.forEach(p => add(p.g, this[p.m], list, (t, i, im) => { Q.setFromAxisAngle(Y, t.rot); M.compose(V.set(t.x, t.y - .12, t.z), Q, S.set(t.s, t.s, t.s)); im.setMatrixAt(i, M);
      const z = (t.k * 7.3) % 1; if (p.m === 'mBark') q.setRGB(1, 1, 1).multiplyScalar(.85 + .3 * z); else if (k.alt) q.set(K.birch[0]).lerp(alt, z).multiplyScalar(1.05 + .2 * ((t.k * 13) % 1)); else { q.copy(a).lerp(b, id === 'autumn' ? clamp(z * 1.5 - .25, 0, 1) : z); if (id === 'autumn' && z > .86) q.set(0x7d8a35); q.multiplyScalar(1.05 + .35 * ((t.k * 13) % 1)); } im.setColorAt(i, q); })); });
    // 바위
    const rg = this.geoRock || (this.geoRock = (() => { const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, n = C.makeNoise(8); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const s = 1 + .5 * n(V.x * 1.3 + 9, V.y * 1.3 + V.z * 1.7) + .2 * n(V.x * 3, V.z * 3 + V.y * 2); p.setXYZ(i, V.x * s * 1.15, V.y * s * .72, V.z * s); } g.computeVertexNormals(); g.userData = { keep: 1 }; return g; })());
    const rc = col(K.rock); add(rg, this.mRock, h.rocks, (t, i, im) => { Q.setFromAxisAngle(Y, t.rot); M.compose(V.set(t.x, t.y + t.s * .1, t.z), Q, S.set(t.s, t.s * (.8 + t.k * .5), t.s)); im.setMatrixAt(i, M); im.setColorAt(i, q.copy(rc).multiplyScalar(.85 + t.k * .4)); });
    // 덤불 · 억새
    const bs = [], R = rng(h.seed + 5), n = C.makeNoise(h.seed + 3), max = this.low ? 500 : 1300; for (let k = 0; k < max * 5 && bs.length < max; k++) { const x = h.ox + 4 + R() * (C.W - 8), z = h.minZ + 4 + R() * (h.maxZ - h.minZ - 8), sf = h.surface(x, z); if (sf !== 'deep' && sf !== 'rough') continue; if (h.dist(x, z) < h.wBase + 7 || n(x * .05, z * .05) < -.05 || h.height(x, z) < .35 || (Math.hypot(x - h.tee.x, z - h.tee.z) < 12)) continue; bs.push({ x, z, y: h.height(x, z), s: .6 + R() * .9, k: R() }); }
    const tg = this.geoTuft || (this.geoTuft = (() => { const g = cards([[0, 0], [1.05, 0], [2.1, 0]].map(([a]) => ({ p: [0, .42, 0], w: 1.1, h: .85, yaw: a, pitch: 0 })), () => [0, 1, 0], y => .6 + y * .6); g.userData = { keep: 1 }; return g; })());
    const bc = col(K.bush); add(tg, this.mTuft, bs, (t, i, im) => { Q.setFromAxisAngle(Y, t.k * 6.28); M.compose(V.set(t.x, t.y - .04, t.z), Q, S.set(t.s, t.s, t.s)); im.setMatrixAt(i, M); im.setColorAt(i, q.copy(bc).multiplyScalar(.9 + t.k * .4)); }, false);
    const spot = (max, gap, dens, seed, sc) => { const L = [], R = rng(h.seed + seed), nn = C.makeNoise(h.seed + seed); for (let k = 0; k < max * 9 && L.length < max; k++) { const x = h.ox + 4 + R() * (C.W - 8), z = h.minZ + 4 + R() * (h.maxZ - h.minZ - 8), sf = h.surface(x, z); if ((sf !== 'deep' && sf !== 'rough') || nn(x * sc, z * sc) < dens || h.dist(x, z) < h.wBase + gap || h.height(x, z) < .4 || Math.hypot(x - h.tee.x, z - h.tee.z) < 7) continue; const g = h.grad(x, z, [0, 0]); if (Math.hypot(g[0], g[1]) > .55) continue; L.push({ x, z, y: h.height(x, z), s: .65 + R() * .6, k: R(), t: nn(x * .012 + 50, z * .012) }); } return L; };
    const fl = spot(this.low ? 900 : 2600, 2.2, .08, 21, .035), fc = K.flower.map(col), gf = this.geoFlower || (this.geoFlower = (() => { const g = cards([0, 1.05, 2.1].map(a => ({ p: [0, .24, 0], w: .80, h: .52, yaw: a, pitch: 0 })), () => [0, 1, 0], y => .75 + y * .4); g.userData = { keep: 1 }; return g; })());
    add(gf, this.mFlower, fl, (t, i, im) => { Q.setFromAxisAngle(Y, t.k * 6.28); M.compose(V.set(t.x, t.y - .03, t.z), Q, S.set(t.s, t.s * (.8 + t.k * .4), t.s)); im.setMatrixAt(i, M); im.setColorAt(i, q.copy(fc[clamp((t.t * .5 + .5) * fc.length + (t.k - .5) * 1.1 | 0, 0, fc.length - 1)]).multiplyScalar(1.12)); }, false);
    const sh = spot(this.low ? 130 : 330, 9, .10, 33, .05), s0 = col(K.shrub[0]), s1 = col(K.shrub[1]), gs = this.geoShrub || (this.geoShrub = (() => { const L = [], r = rng(8); for (let i = 0; i < 20; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .75; L.push({ p: [Math.cos(a) * d, .28 + r() * .55 * (1 - d * .5), Math.sin(a) * d], w: .85, h: .8, yaw: r() * 6.28, pitch: (r() - .5) * 1.8, roll: r() * 6.28 }); } const g = cards(L, (x, y, z) => [x, y + .25, z], (v, x, y) => clamp(.5 + y * .62, .4, 1.15)); g.userData = { keep: 1 }; return g; })());
    add(gs, this.mLeaf, sh, (t, i, im) => { Q.setFromAxisAngle(Y, t.k * 6.28); const c = t.s * 1.15; M.compose(V.set(t.x, t.y - .05, t.z), Q, S.set(c, c * (.75 + t.k * .5), c)); im.setMatrixAt(i, M); im.setColorAt(i, q.copy(s0).lerp(s1, t.k).multiplyScalar(1.15)); });
    // OB 말뚝
    const sk = []; for (let s = 10; s < h.len; s += 26) for (const o of [-76, 76]) { const p = h.at(s), x = p.x - p.dz * o, z = p.z + p.dx * o; if (Math.abs(x) < 176 && h.height(x, z) > .3 && h.dist(x, z) > 70) sk.push({ x, z, y: h.height(x, z) }); }
    const sg = this.geoStake || (this.geoStake = (() => { const g = new T.CylinderGeometry(.05, .05, 1.1, 6); g.translate(0, .5, 0); g.userData = { keep: 1 }; return g; })()); add(sg, this.mRock, sk, (t, i, im) => { M.makeTranslation(t.x, t.y, t.z); im.setMatrixAt(i, M); im.setColorAt(i, q.set(0xf7f5ee)); });
  }
  ribbon(n, c, o) { return new Ribbon(n, c, o); }
  /* ── 매 화면 ── */
  ballColor(c, e) { this.ball.material.color.set(c); this.ball.material.emissive.set(c).multiplyScalar(.33); }
  setBall(b, vis) { const d = this.cam.position.distanceTo(V1.set(b.x, b.y, b.z)), s = Math.max(.0235, d * .0021 * (this.cam.fov / 50)); this.ball.visible = vis !== false; this.ball.scale.setScalar(s); this.ball.position.set(b.x, b.y - C.R + s, b.z); }
  update(dt, t, ball, moving) {
    const u = this.u, h = this.hole, cp = this.cam.position; u.uTime.value = t; this.sky.position.set(cp.x, 0, cp.z); this.cam.getWorldDirection(V1); const fl = Math.hypot(V1.x, V1.z) + 1e-5, A = this.low ? 13 : 20;
    u.uC.value.set(cp.x + V1.x / fl * A, cp.z + V1.z / fl * A, 0); this.grass.visible = cp.y - h.height(cp.x, cp.z) < 16;
    const ext = clamp((cp.y - h.height(cp.x, cp.z)) * 2 + 42, 42, 150), sc = this.sun.shadow.camera; if (Math.abs(sc.right - ext) > 6) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.updateProjectionMatrix(); }
    const g = ext * .82, tx = cp.x + V1.x / fl * g, tz = cp.z + V1.z / fl * g, sn = ext / 128, X = Math.round(tx / sn) * sn, Z = Math.round(tz / sn) * sn; V2.set(X, 0, Z); this.sun.target.position.copy(V2); this.sun.position.copy(u.uSunD.value).multiplyScalar(210).add(V2);
    // 깃발
    const w = h.wind.v, fp = this.flagG.attributes.position, k = clamp(w / 5, .15, 1.2); for (let i = 0; i < fp.count; i++) { const x = this.flagP[i * 3], y = this.flagP[i * 3 + 1], q = x / .62; fp.setXYZ(i, x * (.45 + .55 * Math.min(1, k)), y - q * q * .3 * (1 - Math.min(1, k)), Math.sin(t * (5 + w) - x * 11) * .06 * q * (.4 + k)); } fp.needsUpdate = true; this.flagG.computeVertexNormals();
    const fd = cp.distanceTo(this.flag.position); this.flag.scale.setScalar(clamp(fd / 85, 1, 2.6));
    this.birds.forEach(b => { const a = t * .06 + (b.i > 4 ? 2.4 : 0), R = 90 + (b.i > 4 ? 40 : 0), rk = Math.ceil((b.i % 5) / 2), sd = b.i % 2 ? 1 : -1, cx = h.green.x * .5, cz = h.green.z * .6; b.g.position.set(cx + Math.cos(a - rk * .03) * (R + sd * rk * 2.6), 44 + Math.sin(t * .4 + b.i) * 1.2, cz + Math.sin(a - rk * .03) * (R + sd * rk * 2.6)); b.g.rotation.y = -a + Math.PI; const f = Math.sin(t * 5 + b.i) * .5; b.a.rotation.z = f; b.b.rotation.z = -f; });
    const pd = h.ponds[0]; if (pd) this.ducks.forEach(d => { d.a += dt * (.05 + d.fly * .06); const R = pd.r * (.28 + d.i * .1), x = pd.x + Math.cos(d.a) * R, z = pd.z + Math.sin(d.a) * R; if (moving && Math.hypot(ball.x - x, ball.z - z) < 14 && ball.y < 12) d.scare = 5; d.scare = Math.max(0, (d.scare || 0) - dt); d.fly = clamp(d.fly + (d.scare > 0 ? dt * 5 : -dt * 2.5), 0, 9); d.g.position.set(x, .03 + d.fly + Math.sin(t * 2 + d.i) * .015, z); d.g.rotation.y = -d.a; });
    this.deer.forEach(d => { if (!d.g.visible) return; if (moving && d.flee <= 0 && Math.hypot(ball.x - d.x, ball.z - d.z) < 16) { d.flee = 4; const q = h.near(d.x, d.z), p = h.at(q[1]); d.yaw = Math.atan2(d.x - p.x, d.z - p.z); } if (d.flee > 0) { d.flee -= dt; const nx = d.x + Math.sin(d.yaw) * 8 * dt, nz = d.z + Math.cos(d.yaw) * 8 * dt; if (Math.abs(nx) < 172 && h.height(nx, nz) > .4) { d.x = nx; d.z = nz; } }
      const run = d.flee > 0, p = t * (run ? 13 : 0) + d.ph; d.g.position.set(d.x, h.height(d.x, d.z) + (run ? Math.abs(Math.sin(p * .5)) * .3 : 0), d.z); d.g.rotation.y = d.yaw; d.legs.forEach((l, i) => { l.rotation.x = run ? Math.sin(p + (i > 1 ? 2.4 : 0) + (i % 2) * .5) * .8 : 0; }); d.neck.rotation.x += ((run ? -.1 : Math.sin(t * .35 + d.ph) > -.1 ? 1.5 : 0) - d.neck.rotation.x) * Math.min(1, dt * 3); });
    const F = this.fx; for (let i = 0; i < F.N; i++) { const v = F.v[i]; if (v.l <= 0) { F.s[i] = 0; continue; } v.l -= dt; v.y -= 9 * dt; F.p[i * 3] += v.x * dt; F.p[i * 3 + 1] += v.y * dt; F.p[i * 3 + 2] += v.z * dt; if (v.l <= 0) F.s[i] = 0; } for (const n of ['position', 'color', 'aS']) F.m.geometry.attributes[n].needsUpdate = true;
    this.aim.face(this.cam); this.trail.face(this.cam);
  }
  render() { this.r.render(this.scene, this.cam); }
  size(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fx.m.material.uniforms.uH.value = h * this.r.getPixelRatio(); }
}
const V1 = new T.Vector3(), V2 = new T.Vector3(), V3 = new T.Vector3(), V4 = new T.Vector3();

/* 카메라를 향하는 띠(예상선 · 공 자취) */
class Ribbon {
  constructor(n, c, o) { this.n = n; this.pts = []; const g = new T.BufferGeometry(); this.p = new Float32Array(n * 6); this.a = new Float32Array(n * 2); const ix = []; for (let i = 0; i < n - 1; i++) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('aA', new T.BufferAttribute(this.a, 1)); g.setIndex(ix); this.w = .0026;
    this.mesh = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { c: { value: col(c) }, o: { value: o } }, vertexShader: 'attribute float aA; varying float vA; void main(){ vA=aA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float o; varying float vA; void main(){ gl_FragColor=vec4(c,vA*o); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; }
  set(p) { this.pts = p.length > this.n ? p.slice(-this.n) : p; }
  face(cam) { const P = this.pts, n = P.length; this.mesh.visible = n > 1; if (n < 2) return; for (let i = 0; i < this.n; i++) { const q = P[Math.min(i, n - 1)], a = P[Math.max(0, Math.min(i, n - 1) - 1)], b = P[Math.min(n - 1, i + 1)]; V1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); V2.set(cam.position.x - q[0], cam.position.y - q[1], cam.position.z - q[2]); const d = V2.length(); V1.cross(V2).normalize().multiplyScalar(this.w * Math.max(d, 1.5)); const k = i * 6; this.p[k] = q[0] + V1.x; this.p[k + 1] = q[1] + V1.y; this.p[k + 2] = q[2] + V1.z; this.p[k + 3] = q[0] - V1.x; this.p[k + 4] = q[1] - V1.y; this.p[k + 5] = q[2] - V1.z; this.a[i * 2] = this.a[i * 2 + 1] = (q[3] == null ? 1 : q[3]) * Math.min(1, d / 2.5); }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.aA.needsUpdate = true; }
}

/* 예상 궤적 점선: 멀어도 같은 크기로 보이는 둥근 점 */
class Dots {
  constructor(n) { this.n = n; const g = new T.BufferGeometry(); this.p = new Float32Array(n * 3); this.a = new Float32Array(n); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('aA', new T.BufferAttribute(this.a, 1));
    this.mesh = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { s: { value: Math.min(devicePixelRatio || 1, 2) * 9 } }, vertexShader: 'attribute float aA; uniform float s; varying float vA; void main(){ vA=aA; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=s*mix(.7,1.25,clamp(6./-q.z,0.,1.)); }', fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(mix(vec3(1.,.96,.78),vec3(.11,.18,.14),smoothstep(.58,.72,d)),vA*(1.-smoothstep(.88,1.,d))); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.set([]); }
  set(q) { const n = Math.min(this.n, q.length); for (let i = 0; i < n; i++) { this.p[i * 3] = q[i][0]; this.p[i * 3 + 1] = q[i][1]; this.p[i * 3 + 2] = q[i][2]; this.a[i] = q[i][3]; } const g = this.mesh.geometry; g.setDrawRange(0, n); g.attributes.position.needsUpdate = g.attributes.aA.needsUpdate = true; this.mesh.visible = n > 0; }
}

/* 잎 카드 묶음 → 도형 */
function cards(list, nrm, ao, tint) {
  const P = [], N = [], U = [], Cc = [], I = [], e = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(); list.forEach((c, i) => { e.set(c.pitch, c.yaw, c.roll || 0); for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { v.set(x * c.w, (c.root ? y + .5 : y) * c.h, 0).applyEuler(e); const X = v.x + c.p[0], Y = v.y + c.p[1], Z = v.z + c.p[2], n = nrm(X, Y, Z), l = Math.hypot(...n) || 1, a = ao(y + .5, X, Y, Z); P.push(X, Y, Z); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(x + .5, y + .5); Cc.push(a, a, a); } const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(Cc, 3)); g.setIndex(I); return g;
}
function paint(g, h) { const c = col(h), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; }
function tube(pts, r0, r1, h, seg) { const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(cv, pts.length * 3, 1, seg || 8), p = g.attributes.position, uv = g.attributes.uv, q = new T.Vector3(); for (let i = 0; i < p.count; i++) { const t = uv.getX(i), c = cv.getPointAt(t); q.fromBufferAttribute(p, i).sub(c).multiplyScalar(lerp(r0, r1, t)).add(c); p.setXYZ(i, q.x, q.y, q.z); } g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, h); }
function treeGeos(id) {
  const r = rng(12), all = () => true;
  const crown = (n, cx, cy, R, H, sz) => { const L = []; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * 6.28, q = Math.sqrt(1 - u * u), k = .62 + .36 * Math.sqrt(r()), lump = 1 + .16 * Math.sin(a * 3 + u * 4); L.push({ p: [cx + Math.cos(a) * q * R * k * lump, cy + u * H * k, Math.sin(a) * q * R * k * lump], w: sz * (.8 + r() * .5), h: sz * (.8 + r() * .5), yaw: r() * 6.28, pitch: (r() - .5) * 2.4, roll: r() * 6.28 }); } return cards(L, (x, y, z) => [(x - cx) / R, (y - cy) / H * 1.1 + .35, z / R], (v, x, y, z) => { const d = Math.hypot((x - cx) / R, (y - cy) / H, z / R); return clamp(.36 + d * .5 + (y - cy) / H * .26, .28, 1.12); }); };
  const limbs = (y0, y1, R, h) => { const g = [tube([[0, -.3, 0], [.08, y0 * .6, .04], [0, y1, 0]], .3, .1, h)]; for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(); g.push(tube([[0, y0 * (.75 + i * .06), 0], [Math.cos(a) * R * .3, y0 + .7, Math.sin(a) * R * .3], [Math.cos(a) * R * .7, y0 + 2 + r(), Math.sin(a) * R * .7]], .12, .03, h, 6)); } return T.mergeGeometries(g); };
  const birch = (cy, R, H) => { const w = tube([[0, -.3, 0], [.10, 3, .05], [0, cy + H * .5, 0]], .15, .05, 0xe9e6dc), c = w.attributes.color, p = w.attributes.position; for (let i = 0; i < c.count; i++) { const v = Math.sin(p.getY(i) * 7) > .55 ? .35 : 1; c.setXYZ(i, c.getX(i) * v, c.getY(i) * v, c.getZ(i) * v); } return [{ g: crown(74, 0, cy, R, H, 1.35), m: 'mLeaf' }, { g: w, m: 'mBark' }]; };
  if (id === 'alpine') { const L = [], n = 14; for (let i = 0; i < n; i++) { const t = i / (n - 1), y = 1.2 + t * 10.5, R = 2.95 * Math.pow(1 - t * .93, .85), m = Math.round(lerp(9, 4, t)); for (let k = 0; k < m; k++) { const a = (k / m) * 6.28 + i * .9 + r() * .4; L.push({ p: [Math.sin(a) * .1, y + r() * .3, Math.cos(a) * .1], w: R * .92, h: R * (1 + r() * .14), root: 1, yaw: a, pitch: 1.57 + .28 + r() * .16 - t * .5 }); } } for (let k = 0; k < 3; k++) L.push({ p: [0, 10.6, 0], w: 1.1, h: 2.4, root: 1, yaw: k * 1.05, pitch: 0 });
    const g = cards(L, (x, y, z) => [x, 1.1 + .5 * Math.hypot(x, z), z], (v, x, y, z) => clamp(.42 + Math.hypot(x, z) * .24 + y * .03, 0, 1.15)); return [{ test: t => t.k >= .82, alt: 1, parts: birch(6.1, 2.0, 3.6) }, { test: t => t.k < .82, parts: [{ g, m: 'mFir' }, { g: tube([[0, -.3, 0], [0, 5, 0], [0, 11, 0]], .27, .04, 0x5a4634), m: 'mBark' }] }]; }
  if (id === 'autumn') return [{ test: t => t.k >= .68, alt: 1, parts: birch(6.6, 2.7, 4.0) }, { test: t => t.k < .68, parts: [{ g: crown(125, 0, 6.6, 3.7, 3.9, 2.0), m: 'mLeaf' }, { g: limbs(3.1, 7.2, 3.2, 0x6a5646), m: 'mBark' }] }];
  if (id === 'coast') return [{ test: t => t.k >= .78, alt: 1, parts: [{ g: crown(96, .5, 4.3, 2.6, 1.9, 1.5), m: 'mLeaf' }, { g: limbs(2.2, 4.4, 2.2, 0x6f5a50), m: 'mBark' }] }, { test: t => t.k < .78, parts: [{ g: crown(80, .5, 4.5, 3, 1.75, 1.6), m: 'mLeaf' }, { g: limbs(2.4, 4.6, 2.6, 0x7a6a58), m: 'mBark' }] }];
  const arm = (a, y, l, h) => tube([[0, y, 0], [Math.cos(a) * l, y + .08, Math.sin(a) * l], [Math.cos(a) * l * 1.12, y + .5, Math.sin(a) * l * 1.12], [Math.cos(a) * l * 1.1, y + h, Math.sin(a) * l * 1.1]], .17, .13, 0x5f7f4a), cap = (x, y, z, R) => { const g = new T.SphereGeometry(R, 8, 6); g.translate(x, y, z); g.deleteAttribute('uv'); return paint(g, 0x6d8d54); };
  const cactus = T.mergeGeometries([tube([[0, -.3, 0], [0, 2.4, 0], [0, 4.5, 0]], .27, .2, 0x5f7f4a, 10), cap(0, 4.5, 0, .21), arm(.4, 1.7, .75, 1.7), cap(Math.cos(.4) * .825, 3.4, Math.sin(.4) * .825, .135), arm(3.4, 2.2, .65, 1.2), cap(Math.cos(3.4) * .715, 3.4, Math.sin(3.4) * .715, .135)]);
  const FP = [], FN = [], FU = [], FC = [], FI = []; for (let k = 0; k < 15; k++) { const a = k * 2.4, up = .75 - (k / 15) * 1.0, L = 3.1, w = .62, b = FP.length / 3; for (let j = 0; j <= 6; j++) { const t = j / 6, d = L * t * (1 - .12 * t), y = 8.8 + Math.sin(up) * L * t - 1.75 * t * t; for (const s of [-1, 1]) { FP.push(Math.cos(a) * d - Math.sin(a) * s * w, y - .12, Math.sin(a) * d + Math.cos(a) * s * w); FN.push(Math.cos(a) * .3, 1, Math.sin(a) * .3); FU.push(s * .5 + .5, t); const c = .6 + .5 * t; FC.push(c, c, c); } if (j) { const q = b + j * 2; FI.push(q - 2, q - 1, q, q - 1, q + 1, q); } } }
  const fr = new T.BufferGeometry(); fr.setAttribute('position', new T.Float32BufferAttribute(FP, 3)); fr.setAttribute('normal', new T.Float32BufferAttribute(FN, 3)); fr.setAttribute('uv', new T.Float32BufferAttribute(FU, 2)); fr.setAttribute('color', new T.Float32BufferAttribute(FC, 3)); fr.setIndex(FI);
  return [{ test: t => t.k < .55, parts: [{ g: cactus, m: 'mBark' }] }, { test: t => t.k >= .55, parts: [{ g: fr, m: 'mFrond' }, { g: tube([[.0, -.3, 0], [.25, 3, .1], [.12, 6, .05], [0, 8.8, 0]], .22, .14, 0x8a6e50), m: 'mBark' }] }];
}
/* 두 점을 잇는 둥근 막대 */
function limbGeo(L, r0, r1) { const p = [], n = 5; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; p.push(new T.Vector2(Math.max(.0001, Math.cos(a) * r0), Math.sin(a) * r0)); } for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push(new T.Vector2(Math.max(.0001, Math.cos(a) * r1), L + Math.sin(a) * r1)); } return new T.LatheGeometry(p, 14); }
function mkDeer(antler) {
  const m = new T.MeshLambertMaterial({ color: 0x96673f }), lt = new T.MeshLambertMaterial({ color: 0xd9c6a8 }), g = new T.Group(), add = (p, ge, mt, x, y, z, rx) => { const o = new T.Mesh(ge, mt); o.position.set(x, y, z); o.rotation.x = rx || 0; o.castShadow = true; p.add(o); return o; };
  add(g, limbGeo(.85, .21, .23), m, 0, .95, -.42, Math.PI / 2); add(g, limbGeo(.14, .07, .03), lt, 0, 1.05, -.6, -2.4); const neck = new T.Group(); neck.position.set(0, 1.05, .46); g.add(neck); add(neck, limbGeo(.5, .12, .075), m, 0, 0, 0, .5); add(neck, limbGeo(.24, .095, .045), m, 0, .48, .24, 1.75);
  for (const s of [-1, 1]) { const e = add(neck, limbGeo(.13, .03, .012), m, s * .07, .54, .2, 0); e.rotation.z = -s * 1; if (antler) { const a = add(neck, limbGeo(.42, .016, .008), lt, s * .04, .55, .22, -.3); a.rotation.z = -s * .5; const b = add(neck, limbGeo(.2, .012, .006), lt, s * .15, .74, .16, .5); b.rotation.z = -s * .2; } }
  const legs = []; for (const [x, z] of [[-.12, .36], [.12, .36], [-.12, -.36], [.12, -.36]]) { const p = new T.Group(); p.position.set(x, .9, z); add(p, limbGeo(.86, .068, .028), m, 0, 0, 0, Math.PI); g.add(p); legs.push(p); } return { g, neck, legs, x: 0, z: 0, yaw: 0, flee: 0, ph: 0 };
}

/* ── 골퍼: 몸 +Z = 공 쪽, +X = 목표 쪽 ── */
const Y0 = new T.Vector3(0, 1, 0);
window.GolfWorld = World; window.GolfLook = LOOK;
})();
