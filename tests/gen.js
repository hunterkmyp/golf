// node tests/gen.js — 홀 480개 생성 검사
const C=require('../js/core.js');let bad=0,sl=0,n=0;for(let s=1;s<=480;s++){const par=3+s%3,h=C.makeHole(s*7919,par,s%4),er=m=>{bad++;console.log(s,par,s%4,m)};if(h.surface(h.tee.x,h.tee.z)!=='tee')er('티');if(h.surface(h.pin.x,h.pin.z)!=='green')er('핀');const g=Math.hypot(...h.grad(h.pin.x,h.pin.z,[0,0]));sl=Math.max(sl,g);if(g>.045)er('핀 경사 '+g.toFixed(3));for(let q=0;q<h.len;q+=10){const p=h.at(q),f=h.surface(p.x,p.z);if(f==='ob')er('중심선 OB '+q);if(f==='water'&&par>3)n++;}
// 그린 안에서 멈출 수 없는 곳 / 티 앞 나무
for(const t of h.trees){const q=h.near(t.x,t.z);if(q[0]<9)er('중심선 나무')}}console.log('핀 자리 가장 큰 경사',(sl*100).toFixed(1)+'%','파4·5 중심선 물',n,bad?bad+'개 문제':'문제 없음');process.exit(bad?1:0);
