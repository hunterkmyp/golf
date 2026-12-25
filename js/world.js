/* world.js — 3D 화면(지형 · 물 · 하늘 · 나무 · 풀 · 동물 · 깃발 · 공). 그림은 모두 코드로 만들어 더블클릭 실행에서도 됨 */
(function () {
'use strict';
const T = THREE, C = GolfCore, { clamp, lerp, rng, sstep } = C;
const col = h => new T.Color(h);

const LOOK = {
  alpine: { top: 0x2f6fae, hor: 0xc9dfe9, sun: 0xfff1d6, sunI: 2.9, amb: 0xbfd8ee, gnd: 0x5c6b43, ambI: 1.25, dir: [.55, .62, .38], cloud: .5, fog: .00085,
    fw: 0x7c9f55, gr: 0x8cb163, ro: 0x637d45, dp: 0x5a7040, soil: 0x6d5b41, rock: 0x7d8078, sand: 0xeadcb6, wat: 0x11424a, mtn: 0x58736f, mh: 210, leafA: 0x44614a, leafB: 0x5d7a4c, bush: 0x7a8a4c },
  coast: { top: 0x2b78b8, hor: 0xdcebf0, sun: 0xfff6e4, sunI: 3.0, amb: 0xcfe4f2, gnd: 0x79775a, ambI: 1.25, dir: [-.6, .66, .3], cloud: .62, fog: .0009,
    fw: 0x86a45a, gr: 0x92b468, ro: 0x9a9a52, dp: 0xa79a5a, soil: 0x8d7a58, rock: 0x8b857a, sand: 0xf0e4c4, wat: 0x0e4d63, mtn: 0x7e8f7c, mh: 60, leafA: 0x466b3c, leafB: 0x5f8045, bush: 0xb5a765 },
  autumn: { top: 0x4c80b4, hor: 0xf0dcc0, sun: 0xffdca6, sunI: 3.0, amb: 0xe0d6d2, gnd: 0x7a5e3b, ambI: 1.15, dir: [.7, .42, .42], cloud: .42, fog: .001,
    fw: 0x829a50, gr: 0x90ad5e, ro: 0x7f8038, dp: 0x86713a, soil: 0x74563a, rock: 0x86796c, sand: 0xead9b0, wat: 0x1d4148, mtn: 0x8d7358, mh: 130, leafA: 0xc4552a, leafB: 0xe0a236, bush: 0xb5823a },
  desert: { top: 0x3576b4, hor: 0xf3d3b0, sun: 0xffe3b8, sunI: 3.1, amb: 0xe8d6cc, gnd: 0xa06a45, ambI: 1.15, dir: [-.62, .5, .45], cloud: .22, fog: .00075,
    fw: 0x85a05a, gr: 0x90b166, ro: 0xb0905a, dp: 0xc4825a, soil: 0xbb6e47, rock: 0xb5633f, sand: 0xf2dfb4, wat: 0x14585c, mtn: 0xb0623f, mh: 170, leafA: 0x5f8448, leafB: 0x6e9447, bush: 0x9a9a58 },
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
  tuft: () => canvasTex(128, 128, (g, w) => { const r = rng(21); for (let i = 0; i < 46; i++) { const x = 64 + (r() - .5) * 60, tx = 64 + (r() - .5) * 120, ty = 6 + r() * 60; g.strokeStyle = shade(r, 135, 245); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x, 70, tx, ty); g.stroke(); } }),
};

/* ── 하늘 색 함수: 하늘과 물 반사가 함께 씀 ── */
const SKY = `uniform vec3 uTop,uHor,uSunC,uSunD; uniform float uCloud,uTime; uniform sampler2D uNoise;
vec3 skyCol(vec3 d,float cl){ float h=max(d.y,0.); vec3 c=mix(uHor,uTop,1.-exp(-h*3.6)); float s=max(dot(d,uSunD),0.);
 c+=uSunC*(pow(s,8.)*.10+pow(s,90.)*.25);
 if(cl>.5&&d.y>.015){ vec2 p=d.xz/(d.y+.16)*.085+uTime*.0006; float n=texture2D(uNoise,p).r*.62+texture2D(uNoise,p*2.7+.3).g*.28+texture2D(uNoise,p*7.1).b*.1;
  float n2=texture2D(uNoise,p+uSunD.xz*.012).r; float a=smoothstep(1.-uCloud,1.18-uCloud,n)*smoothstep(.015,.16,d.y); vec3 cc=mix(vec3(1.),uHor*.86,clamp((n2-.42)*1.7,0.,.75)); c=mix(c,cc*1.04,a*.88);} return c; }`;

/* ── 땅 색 함수: 지형과 풀잎이 함께 씀 ── */
const GROUND = `uniform sampler2D uMask,uNoise,uHgt; uniform vec4 uRect; uniform vec3 cFw,cGr,cRo,cDp,cSoil,cRock,cSand; uniform float uRot,uDesert;
vec4 maskAt(vec2 p){ return texture2D(uMask,(p-uRect.xy+.5)/(uRect.zw+1.)); }
float sd(float v){ return (v-.5)*16.; }
vec3 groundCol(vec2 p,vec4 m,float slope){
 vec4 n1=texture2D(uNoise,p*.011), n2=texture2D(uNoise,p*.083), n3=texture2D(uNoise,p*.61);
 float fw=sd(m.r)+(n3.r-.5)*.5, gr=sd(m.g), bk=sd(m.b)+(n3.g-.5)*.5;
 vec3 ro=mix(cRo,cDp,smoothstep(.38,.7,n1.r)); ro=mix(ro,cSoil,smoothstep(.60,.80,n2.g+slope*.5)*(.22+uDesert*.45)); ro*=.72+.56*n2.b; ro*=.84+.32*n3.b;
 float ca=cos(uRot),sa=sin(uRot); vec2 q=vec2(p.x*ca-p.y*sa,p.x*sa+p.y*ca);
 float st=smoothstep(-.12,.12,sin(q.x*.63)), st2=smoothstep(-.12,.12,sin(q.y*.63));
 vec3 f=cFw*(.9+.15*st+.05*st2)*(.9+.2*n2.b)*(.94+.12*n3.b);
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
    const u = this.u = { uTime: { value: 0 }, uTop: { value: col(0) }, uHor: { value: col(0) }, uSunC: { value: col(0) }, uSunD: { value: new T.Vector3(0, 1, 0) }, uCloud: { value: .5 }, uNoise: { value: this.noise },
      uMask: { value: null }, uHgt: { value: null }, uRect: { value: new T.Vector4() }, uRot: { value: .4 }, uDesert: { value: 0 }, uGrid: { value: 0 }, uGridC: { value: new T.Vector3() }, uWat: { value: col(0) },
      cFw: { value: col(0) }, cGr: { value: col(0) }, cRo: { value: col(0) }, cDp: { value: col(0) }, cSoil: { value: col(0) }, cRock: { value: col(0) }, cSand: { value: col(0) }, uWind: { value: new T.Vector2() }, uC: { value: new T.Vector3() } };
    this.hemi = new T.HemisphereLight(0xffffff, 0x555555, 1); this.sun = new T.DirectionalLight(0xffffff, 3);
    const s = this.sun.shadow; this.sun.castShadow = true; s.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); s.camera.near = 1; s.camera.far = 420; s.bias = -.0006; s.normalBias = .06; s.radius = 3;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    // 하늘
    this.sky = new T.Mesh(new T.SphereGeometry(3000, 32, 20), new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: SKY + 'varying vec3 vD; void main(){ vec3 d=normalize(vD); vec3 c=skyCol(d,1.); c+=uSunC*smoothstep(.99965,.9998,dot(d,uSunD))*6.; gl_FragColor=vec4(c,1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' }));
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.mkWater(); this.mkMats(); this.mkGrass(); this.mkProps(); this.mkFx();
    this.holeG = new T.Group(); this.scene.add(this.holeG);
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
        vec3 body=mix(uWat*2.6+.03,uWat,1.-exp(-dep*.9)); vec3 c=mix(body,skyCol(r,1.),F); c+=uSunC*pow(max(dot(r,uSunD),0.),320.)*3.;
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
          { float dd=length(vViewPosition); vec2 e=vec2(.35,0.); float k=.55*smoothstep(70.,8.,dd)*(1.-smoothstep(-.3,.1,sd(mk.g))*.85); float a0=texture2D(uNoise,vWp.xz*.31).a; vec2 gd=vec2(texture2D(uNoise,(vWp.xz+e)*.31).a-a0,texture2D(uNoise,(vWp.xz+e.yx)*.31).a-a0); normal=normalize(normal-(viewMatrix*vec4(gd.x,0.,gd.y,0.)).xyz*k*2.2); }`)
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
    this.mLeaf = leaf(this.tex.leaf, .035); this.mFir = leaf(this.tex.fir, .012); this.mFrond = leaf(this.tex.frond, .02); this.mTuft = leaf(this.tex.tuft, .5);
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
          float ph=uTime*2.3+o.x*.7+o.y*.5; v.xz+=(uWind*.03+vec2(sin(ph),cos(ph*1.1))*.05*(1.+length(uWind)*.15))*v.y; vec3 transformed=vec3(o.x+v.x,y+v.y,o.y+v.z); vC=groundCol(o,mk,0.)*mix(.72,1.28,step(.01,position.y))*(.88+.24*aO.z); if(hh<.004) transformed=vec3(0.,-90.,0.);`);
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
    this.ring = new T.Mesh(new T.RingGeometry(.82, 1, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthTest: false, side: T.DoubleSide })); this.ring.rotation.x = -Math.PI / 2; this.ring.renderOrder = 6; this.scene.add(this.ring);
    this.golfer = new Golfer(); this.scene.add(this.golfer.g);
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
    G.traverse(o => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); G.clear(); if (u.uMask.value) { u.uMask.value.dispose(); u.uHgt.value.dispose(); }
    u.uTop.value.set(K.top); u.uHor.value.set(K.hor); u.uSunC.value.set(K.sun); u.uSunD.value.set(...K.dir).normalize(); u.uCloud.value = K.cloud; u.uWat.value.set(K.wat);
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
    this.trail.set([]); this.aim.set([]); this.ring.visible = false;
  }
  mkFar(h, K, G) {
    const n = C.makeNoise(h.seed ^ 99), cz = (h.minZ + h.maxZ) / 2, hz = (h.maxZ - h.minZ) / 2, per = [], st = 10; const xs = C.W / 2;
    for (let x = -xs; x < xs; x += st) per.push([x, h.minZ]); for (let z = h.minZ; z < h.maxZ; z += st) per.push([xs, z]); for (let x = xs; x > -xs; x -= st) per.push([x, h.maxZ]); for (let z = h.maxZ; z > h.minZ; z -= st) per.push([-xs, z]); per.push(per[0]);
    const fs = [1, 1.12, 1.35, 1.7, 2.2, 3, 4, 5.4], P = [], Cc = [], ix = [], m = per.length, a = col(K.dp).lerp(col(K.ro), .4).multiplyScalar(.92), b = col(K.mtn), sn = col(0xeef2f2), q = new T.Color();
    fs.forEach((f, j) => per.forEach(([x, z], i) => { const X = x * f * (j ? 1.25 : 1), Z = cz + (z - cz) * f, e = h.height(clamp(x, -xs + 1, xs - 1), clamp(z, h.minZ + 1, h.maxZ - 1)); const t = sstep(1, 3.2, f);
      let rg = 1 - Math.abs(n.fbm(X * .0022 + 5, Z * .0022, 4)) * 2.1, y = K.mh * (.12 + .88 * t) * Math.max(0, rg) * (.75 + .5 * n(X * .001, Z * .001)) + 14 * n(X * .02, Z * .02); if (j === fs.length - 1) y *= .4;
      if (h.seaSide) { const w = 1 - sstep(-40, 90, x * h.seaSide); y = lerp(-9, y, w); if (e < 0) y = -9; }
      y = lerp(e, y, sstep(1, 1.6, f)); P.push(X, y, Z); q.copy(a).lerp(b, sstep(20, 80, y)); if (K === LOOK.alpine) q.lerp(sn, sstep(120, 165, y + 26 * n(X * .02, Z * .02))); const v = .85 + .3 * n(X * .03, Z * .03); Cc.push(q.r * v, q.g * v, q.b * v);
      if (j && i) { const k = j * m + i; ix.push(k - m - 1, k - 1, k - m, k - m, k - 1, k); } }));
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(Cc, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
    this.mFar.side = T.DoubleSide; const me = new T.Mesh(g, this.mFar); G.add(me); this.mFar.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);'); };
  }
  mkTrees(h, K, G, id) {
    const key = 'geo_' + id, r = rng(31); let geo = this[key];
    if (!geo) { geo = this[key] = treeGeos(id); geo.forEach(k => k.parts.forEach(p => p.g.userData = { keep: 1 })); }
    const M = new T.Matrix4(), Q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), V = new T.Vector3(), S = new T.Vector3(), a = col(K.leafA), b = col(K.leafB), q = new T.Color(), add = (g, mat, list, cb, sh) => { if (!list.length) return; const im = new T.InstancedMesh(g, mat, list.length); im.userData.keep = 1; list.forEach((t, i) => { cb(t, i, im); }); im.castShadow = sh !== false; im.receiveShadow = true; im.frustumCulled = false; G.add(im); };
    geo.forEach((k, gi) => { const list = h.trees.filter(t => k.test(t)); k.parts.forEach(p => add(p.g, this[p.m], list, (t, i, im) => { Q.setFromAxisAngle(Y, t.rot); M.compose(V.set(t.x, t.y - .12, t.z), Q, S.set(t.s, t.s, t.s)); im.setMatrixAt(i, M);
      const z = (t.k * 7.3) % 1; if (p.m === 'mBark') q.setRGB(1, 1, 1).multiplyScalar(.85 + .3 * z); else { q.copy(a).lerp(b, id === 'autumn' ? clamp(z * 1.5 - .25, 0, 1) : z); if (id === 'autumn' && z > .86) q.set(0x7d8a35); q.multiplyScalar(1.05 + .35 * ((t.k * 13) % 1)); } im.setColorAt(i, q); })); });
    // 바위
    const rg = this.geoRock || (this.geoRock = (() => { const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, n = C.makeNoise(8); for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const s = 1 + .5 * n(V.x * 1.3 + 9, V.y * 1.3 + V.z * 1.7) + .2 * n(V.x * 3, V.z * 3 + V.y * 2); p.setXYZ(i, V.x * s * 1.15, V.y * s * .72, V.z * s); } g.computeVertexNormals(); g.userData = { keep: 1 }; return g; })());
    const rc = col(K.rock); add(rg, this.mRock, h.rocks, (t, i, im) => { Q.setFromAxisAngle(Y, t.rot); M.compose(V.set(t.x, t.y + t.s * .1, t.z), Q, S.set(t.s, t.s * (.8 + t.k * .5), t.s)); im.setMatrixAt(i, M); im.setColorAt(i, q.copy(rc).multiplyScalar(.85 + t.k * .4)); });
    // 덤불 · 억새
    const bs = [], R = rng(h.seed + 5), n = C.makeNoise(h.seed + 3), max = this.low ? 500 : 1300; for (let k = 0; k < max * 5 && bs.length < max; k++) { const x = h.ox + 4 + R() * (C.W - 8), z = h.minZ + 4 + R() * (h.maxZ - h.minZ - 8), sf = h.surface(x, z); if (sf !== 'deep' && sf !== 'rough') continue; if (h.dist(x, z) < h.wBase + 7 || n(x * .05, z * .05) < -.05 || h.height(x, z) < .35 || (Math.hypot(x - h.tee.x, z - h.tee.z) < 12)) continue; bs.push({ x, z, y: h.height(x, z), s: .6 + R() * .9, k: R() }); }
    const tg = this.geoTuft || (this.geoTuft = (() => { const g = cards([[0, 0], [1.05, 0], [2.1, 0]].map(([a]) => ({ p: [0, .42, 0], w: 1.1, h: .85, yaw: a, pitch: 0 })), () => [0, 1, 0], y => .6 + y * .6); g.userData = { keep: 1 }; return g; })());
    const bc = col(K.bush); add(tg, this.mTuft, bs, (t, i, im) => { Q.setFromAxisAngle(Y, t.k * 6.28); M.compose(V.set(t.x, t.y - .04, t.z), Q, S.set(t.s, t.s, t.s)); im.setMatrixAt(i, M); im.setColorAt(i, q.copy(bc).multiplyScalar(.9 + t.k * .4)); }, false);
    // OB 말뚝
    const sk = []; for (let s = 10; s < h.len; s += 26) for (const o of [-76, 76]) { const p = h.at(s), x = p.x - p.dz * o, z = p.z + p.dx * o; if (Math.abs(x) < 176 && h.height(x, z) > .3 && h.dist(x, z) > 70) sk.push({ x, z, y: h.height(x, z) }); }
    const sg = this.geoStake || (this.geoStake = (() => { const g = new T.CylinderGeometry(.05, .05, 1.1, 6); g.translate(0, .5, 0); g.userData = { keep: 1 }; return g; })()); add(sg, this.mRock, sk, (t, i, im) => { M.makeTranslation(t.x, t.y, t.z); im.setMatrixAt(i, M); im.setColorAt(i, q.set(0xf7f5ee)); });
  }
  /* ── 매 화면 ── */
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

/* 잎 카드 묶음 → 도형 */
function cards(list, nrm, ao, tint) {
  const P = [], N = [], U = [], Cc = [], I = [], e = new T.Euler(0, 0, 0, 'YXZ'), v = new T.Vector3(); list.forEach((c, i) => { e.set(c.pitch, c.yaw, c.roll || 0); for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { v.set(x * c.w, (c.root ? y + .5 : y) * c.h, 0).applyEuler(e); const X = v.x + c.p[0], Y = v.y + c.p[1], Z = v.z + c.p[2], n = nrm(X, Y, Z), l = Math.hypot(...n) || 1, a = ao(y + .5, X, Y, Z); P.push(X, Y, Z); N.push(n[0] / l, n[1] / l, n[2] / l); U.push(x + .5, y + .5); Cc.push(a, a, a); } const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('color', new T.Float32BufferAttribute(Cc, 3)); g.setIndex(I); return g;
}
function paint(g, h) { const c = col(h), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; }
function tube(pts, r0, r1, h, seg) { const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(cv, pts.length * 3, 1, seg || 8), p = g.attributes.position, uv = g.attributes.uv, q = new T.Vector3(); for (let i = 0; i < p.count; i++) { const t = uv.getX(i), c = cv.getPointAt(t); q.fromBufferAttribute(p, i).sub(c).multiplyScalar(lerp(r0, r1, t)).add(c); p.setXYZ(i, q.x, q.y, q.z); } g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, h); }
function treeGeos(id) {
  const r = rng(12), all = () => true;
  if (id === 'alpine') { const L = [], n = 11; for (let i = 0; i < n; i++) { const t = i / (n - 1), y = 1.5 + t * 10.2, R = 2.95 * Math.pow(1 - t * .93, .85), m = Math.round(lerp(9, 4, t)); for (let k = 0; k < m; k++) { const a = (k / m) * 6.28 + i * .9 + r() * .4; L.push({ p: [Math.sin(a) * .1, y + r() * .3, Math.cos(a) * .1], w: R * .92, h: R * (1 + r() * .14), root: 1, yaw: a, pitch: 1.57 + .28 + r() * .16 - t * .5 }); } } for (let k = 0; k < 3; k++) L.push({ p: [0, 10.6, 0], w: 1.1, h: 2.4, root: 1, yaw: k * 1.05, pitch: 0 });
    const g = cards(L, (x, y, z) => [x, 1.1 + .5 * Math.hypot(x, z), z], (v, x, y, z) => clamp(.42 + Math.hypot(x, z) * .24 + y * .03, 0, 1.15)); return [{ test: all, parts: [{ g, m: 'mFir' }, { g: tube([[0, -.3, 0], [0, 5, 0], [0, 11, 0]], .27, .04, 0x5a4634), m: 'mBark' }] }]; }
  const crown = (n, cx, cy, R, H, sz) => { const L = []; for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * 6.28, q = Math.sqrt(1 - u * u), k = .62 + .36 * Math.sqrt(r()), lump = 1 + .16 * Math.sin(a * 3 + u * 4); L.push({ p: [cx + Math.cos(a) * q * R * k * lump, cy + u * H * k, Math.sin(a) * q * R * k * lump], w: sz * (.8 + r() * .5), h: sz * (.8 + r() * .5), yaw: r() * 6.28, pitch: (r() - .5) * 2.4, roll: r() * 6.28 }); } return cards(L, (x, y, z) => [(x - cx) / R, (y - cy) / H * 1.1 + .35, z / R], (v, x, y, z) => { const d = Math.hypot((x - cx) / R, (y - cy) / H, z / R); return clamp(.36 + d * .5 + (y - cy) / H * .26, .28, 1.12); }); };
  const limbs = (y0, y1, R, h) => { const g = [tube([[0, -.3, 0], [.08, y0 * .6, .04], [0, y1, 0]], .3, .1, h)]; for (let i = 0; i < 5; i++) { const a = i * 1.26 + r(); g.push(tube([[0, y0 * (.75 + i * .06), 0], [Math.cos(a) * R * .3, y0 + .7, Math.sin(a) * R * .3], [Math.cos(a) * R * .7, y0 + 2 + r(), Math.sin(a) * R * .7]], .12, .03, h, 6)); } return T.mergeGeometries(g); };
  if (id === 'autumn') return [{ test: all, parts: [{ g: crown(125, 0, 6.6, 3.7, 3.9, 2.0), m: 'mLeaf' }, { g: limbs(3.1, 7.2, 3.2, 0x6a5646), m: 'mBark' }] }];
  if (id === 'coast') return [{ test: all, parts: [{ g: crown(80, .5, 4.5, 3, 1.75, 1.6), m: 'mLeaf' }, { g: limbs(2.4, 4.6, 2.6, 0x7a6a58), m: 'mBark' }] }];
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
class Golfer {
  constructor() {
    const g = this.g = new T.Group(), M = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .8 }, o)), skin = M(0xe0ac88, { roughness: .6 }), shirt = this.shirt = M(0xf1ead8), pants = M(0x27405a), shoe = M(0xf3f0e8), cap = M(0xd9432a), dark = M(0x2a211c), glove = M(0xffffff), steel = M(0xc9ced2, { metalness: .85, roughness: .3 }), belt = M(0x5a3b22);
    const add = (ge, m, p) => { const o = new T.Mesh(ge, m); o.castShadow = true; (p || g).add(o); return o; }; this.j = {}; const J = this.j;
    this.UL = .3; this.FL = .29; this.TL = .44; this.SL = .43;
    for (const s of ['L', 'R']) { J['ua' + s] = add(limbGeo(.3, .056, .044), skin); J['sl' + s] = add(limbGeo(.17, .074, .064), shirt); J['fa' + s] = add(limbGeo(.29, .044, .032), skin); J['th' + s] = add(limbGeo(.44, .092, .066), pants); J['sh' + s] = add(limbGeo(.43, .068, .046), pants); const f = J['ft' + s] = new T.Group(); g.add(f); const b = add(limbGeo(.17, .047, .044), shoe, f); b.rotation.x = Math.PI / 2; b.position.set(0, .046, -.06); b.scale.set(1.05, 1, .92); const so = add(new T.BoxGeometry(.088, .018, .25), dark, f); so.position.set(0, .009, .025); }
    const prof = [[.001, -.02], [.128, 0], [.142, .06], [.146, .16], [.163, .27], [.182, .37], [.188, .43], [.165, .485], [.105, .53], [.062, .55], [.055, .6]].map(p => new T.Vector2(...p)), tg = new T.LatheGeometry(prof, 24); tg.scale(1.06, 1, .7); tg.computeVertexNormals(); this.torso = new T.Group(); g.add(this.torso); add(tg, shirt, this.torso);
    const col1 = add(new T.TorusGeometry(.062, .014, 8, 20), shirt, this.torso); col1.rotation.x = Math.PI / 2; col1.position.y = .555; const nk = add(new T.CylinderGeometry(.05, .056, .13, 14), skin, this.torso); nk.position.y = .6;
    this.hips = new T.Group(); g.add(this.hips); const hp = add(new T.SphereGeometry(.16, 20, 14), pants, this.hips); hp.scale.set(1.02, .82, .8); const bl = add(new T.CylinderGeometry(.158, .162, .038, 24), belt, this.hips); bl.scale.set(1.05, 1, .74); bl.position.y = .085;
    const hd = this.head = new T.Group(); g.add(hd); const sk = add(new T.SphereGeometry(.105, 24, 18), skin, hd); sk.scale.set(.86, 1.08, .98); sk.position.y = .1; const jaw = add(new T.SphereGeometry(.07, 18, 12), skin, hd); jaw.scale.set(.86, .8, .9); jaw.position.set(0, .03, .03); const nose = add(new T.SphereGeometry(.016, 8, 8), skin, hd); nose.position.set(0, .085, .106); const hair = add(new T.SphereGeometry(.107, 20, 14, 0, 6.3, 0, 1.62), dark, hd); hair.scale.set(.9, 1.02, .98); hair.position.set(0, .104, -.012); hair.rotation.x = -.45;
    for (const s of [-1, 1]) { const e = add(new T.SphereGeometry(.02, 8, 8), skin, hd); e.scale.set(.5, 1.1, .8); e.position.set(s * .091, .092, 0); const y = add(new T.SphereGeometry(.0105, 8, 8), dark, hd); y.position.set(s * .034, .108, .098); }
    const cr = add(new T.SphereGeometry(.112, 24, 14, 0, 6.3, 0, 1.45), cap, hd); cr.scale.set(.9, 1.0, 1.0); cr.position.y = .125; const vs = add(new T.CylinderGeometry(.085, .085, .009, 24, 1, false, -1.45, 2.9), cap, hd); vs.scale.set(.93, 1, 1.25); vs.position.set(0, .142, .055); vs.rotation.x = .14;
    this.hands = new T.Group(); g.add(this.hands); const h1 = add(new T.SphereGeometry(.043, 12, 10), glove, this.hands), h2 = add(new T.SphereGeometry(.041, 12, 10), skin, this.hands); h1.position.y = .03; h1.scale.set(.9, 1.15, 1); h2.position.y = -.045; h2.scale.set(.9, 1.15, 1);
    this.club = new T.Group(); g.add(this.club); this.shaft = add(new T.CylinderGeometry(.0065, .0045, 1, 8), steel, this.club); const gp = add(new T.CylinderGeometry(.012, .010, .26, 10), dark, this.club); gp.position.y = .02; this.headW = add(new T.SphereGeometry(.056, 20, 14), M(0x23282c, { metalness: .5, roughness: .25 }), this.club); this.headW.scale.set(.82, .55, 1); this.headI = add(new T.BoxGeometry(.02, .05, .078), steel, this.club); this.headP = add(new T.BoxGeometry(.03, .026, .11), steel, this.club);
    this.setClub('1W'); this.s = { phi: 0, cock: 0, sh: 0, hip: 0, w: 0 }; this.pose(0);
  }
  setClub(id) { const w = id === '1W' || id === '3W' || id === '4H', p = id === 'PT'; this.putter = p; this.headW.visible = w; this.headI.visible = !w && !p; this.headP.visible = p; if (w) this.headW.scale.setScalar(1).multiply(new T.Vector3(.82, .55, 1)).multiplyScalar(id === '1W' ? 1 : id === '3W' ? .82 : .68);
    this.bz = p ? .52 : { '1W': .92, '3W': .86, '4H': .82 }[id] || (id === '5I' ? .78 : id === '7I' ? .74 : .68); this.bx = id === '1W' ? .16 : .04; this.lean = p ? .56 : w ? .42 : .5; }
  place(x, y, z, aim) { const c = Math.cos(aim), s = Math.sin(aim);   // +X → (sin,0,-cos) , +Z → (cos,0,sin)
    this.g.rotation.y = Math.PI / 2 - aim; const bx = this.bx, bz = this.bz; this.g.position.set(x - (s * bx + c * bz), y, z - (-c * bx + s * bz)); }
  /* t: 0 준비 · -1 백스윙 끝 · 0+ 임팩트 뒤 · 1 마무리 */
  pose(t, k) {
    k = k == null ? 1 : k; const J = this.j, P = this.putter; let phi, cock, sh, hip, w;
    if (P) { phi = t * .55 * k; cock = 0; sh = t * .28 * k; hip = 0; w = 0; }
    else if (t < 0) { const q = -t; phi = -2.4 * q * k; cock = -1.55 * sstep(.12, .75, q * k); sh = -1.5 * q * k; hip = -.62 * q * k; w = -.05 * q * k; }
    else { phi = 2.55 * t * k; cock = 1.75 * sstep(.25, .9, t * k); sh = 1.75 * t * k; hip = 1.35 * t * k; w = .1 * t * k; }
    if (this.lag && t < 0) { cock = -1.55 * k * sstep(.02, .5, -t); hip = lerp(.35, -.62 * k, sstep(0, 1, -t)); w = lerp(.07, -.05, -t); }
    const lean = this.lean * (t > 0 && !P ? 1 - .75 * sstep(.35, 1, t * k) : 1), hp = new T.Vector3(w, .9, -.1 + lean * .02); this.hips.position.copy(hp); this.hips.rotation.set(lean * .4, hip, 0, 'YXZ');
    const ax = new T.Vector3(0, Math.cos(lean), Math.sin(lean)); this.torso.position.copy(hp).addScaledVector(ax, .06); const q0 = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), ax), qy = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), sh * .8); this.torso.quaternion.copy(q0).multiply(qy);
    const at = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(this.torso.quaternion).add(this.torso.position), sL = at(.185, .44, 0), sR = at(-.185, .44, 0);
    this.head.position.copy(at(0, .63, .012)); const lk = t > 0 && !P ? sstep(.3, .8, t * k) : 0; this.head.rotation.set(lerp(lean + .35, .02, lk), lerp(clamp(sh * .12, -.2, .2), 1.35, lk), 0, 'YXZ');
    // 스윙 원: 중심 → 공 방향이 0
    const hub = at(0, .4, .06).lerp(new T.Vector3(0, .9 + .46 * Math.cos(this.lean), .46 * Math.sin(this.lean)), .75), B = new T.Vector3(this.bx * .3, .03, this.bz), e1 = B.clone().sub(hub), D = e1.length(); e1.normalize(); const e2 = new T.Vector3(1, 0, 0).addScaledVector(e1, -e1.x).normalize(), r = lerp(.56, .44, sstep(1, 2.4, Math.abs(phi)));
    const dir = a => e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)), H = hub.clone().addScaledVector(dir(phi), r); if (!P) H.addScaledVector(new T.Vector3(0, 0, 1), .1 * sstep(1.2, 2.4, Math.abs(phi)));
    const cd = dir(phi + cock), len = D - .56; this.hands.position.copy(H); this.hands.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), cd); this.club.position.copy(H); this.club.quaternion.copy(this.hands.quaternion); this.shaft.scale.y = len; this.shaft.position.y = -len / 2; for (const h of [this.headW, this.headI, this.headP]) h.position.set(0, -len, h === this.headW ? .025 : .03);
    const link = (m, a, b) => { m.position.copy(a); m.quaternion.setFromUnitVectors(Y0, V3.copy(b).sub(a).normalize()); };
    const ik = (a, c, l1, l2, pole) => { const d = V4.copy(c).sub(a), L = Math.min(d.length(), (l1 + l2) * .999), n = d.clone().normalize(), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), q = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); return a.clone().addScaledVector(n, x).addScaledVector(q, y); };
    const tq = v => v.applyQuaternion(this.torso.quaternion); for (const [s, S, pl] of [['L', sL, tq(new T.Vector3(.7, -.8, -.3))], ['R', sR, tq(new T.Vector3(-.7, -.8, -.3))]]) { const wr = H.clone().addScaledVector(cd, s === 'L' ? -.03 : .04), e = ik(S, wr, .3, .29, pl); link(J['ua' + s], S, e); link(J['sl' + s], S, e); link(J['fa' + s], e, wr); }
    const hy = new T.Quaternion().setFromAxisAngle(Y0, hip); for (const [s, x] of [['L', .19], ['R', -.19]]) { const hj = new T.Vector3(x * .5, -.03, 0).applyQuaternion(hy).add(hp), up = s === 'R' && t > 0 && !P ? sstep(.25, 1, t * k) : 0, an = new T.Vector3(x + up * .06, .1 + up * .1, up * .02), kn = ik(hj, an, .44, .43, new T.Vector3(x * (s === 'R' ? 1 - up * 3 : 1) + up * .5, 0, 1)); link(J['th' + s], hj, kn); link(J['sh' + s], kn, an); const f = J['ft' + s]; f.position.set(an.x, up * .1, an.z); f.rotation.set(up * .85, (s === 'L' ? .3 : -.12) + up * .9, 0, 'YXZ'); }
  }
}
const Y0 = new T.Vector3(0, 1, 0);
window.GolfWorld = World; window.GolfLook = LOOK;
})();
