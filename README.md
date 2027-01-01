# 버디 브리즈

`index.html` 을 두 번 누르면 실행됩니다. 인터넷이 필요 없습니다.

- `js/core.js` 코스 생성 · 공 물리 · 클럽 / `js/world.js` 3D 화면 / `js/game.js` 진행 · 조작 / `js/sound.js` 소리
- `vendor/three.js` three.js 0.170.0 (MIT, `LICENSE-three.txt`)
- 시험: `node tests/test.js` (거리 · 자동 플레이), `node tests/gen.js` (홀 480개 검사)
- 저장: 브라우저의 `game.golf.save` · `game.golf.rec` · `game.golf.opt`
- `_draft/` 안티그래비티 초안(그대로 보관)

## 온라인 순위
- Firebase `golf-70cfb` (Firestore). 규칙 파일: `firestore.rules` — Firebase 콘솔의 "규칙" 탭에 붙여 넣고 "게시"해야 동작합니다.
- 코드: `js/rank.js`. 순위를 보거나 올릴 때만 인터넷에 접속합니다.

## 웹판
- 주소: https://hunterkmyp.github.io/golf/ · 저장소 `hunterkmyp/golf` (이 폴더 그대로, `_draft` 는 제외)
- 고친 뒤 `git add -A` → `git commit` → `git push`

## 골퍼
- 캐릭터 여덟 명(솔이 · 단이 · 바다 · 노을 · 하늘 · 별이 · 이슬 · 가람, 모두 성인 프로 골퍼이고 이 게임을 위해 만든 인물)은 VRoid Studio로 만들고 VRM으로 내보낸 것. 자동이면 고원 = 솔이 · 이슬, 단풍 = 단이 · 가람, 해안 = 바다 · 하늘, 협곡 = 노을 · 별이(코스 번호가 짝수면 앞, 홀수면 뒤). 능력 차이는 없음
- `js/char_*.js` 게임용으로 줄인 캐릭터(한 명 약 0.7MB, 쓸 때만 읽음). 만드는 법: `python tools/vrm_pack.py 원본.vrm js/char_sol.js sol` — 색과 옷 무늬는 `tools/paint_*.py`, 허리선(윗옷 넣어 입기 · 허리띠)은 `tuck` · `belt`
- `js/vrmgolfer.js` 스윙 자세를 VRM 뼈대에 맞춤, 표정, 머리카락 · 치마 흔들림. `js/golfer.js` 는 자세 계산과 클럽, 그리고 캐릭터 파일을 못 받았을 때 쓰는 예비 모델
- `vendor/vrm.js` three-vrm 3 + GLTFLoader (MIT, `LICENSE-three-vrm.txt`, `LICENSE-three.txt`)
- VRoid 작업 파일과 원본 VRM은 메인컴 `_vroid/` 에만 있고 저장소에는 올리지 않음

## 풍경
- `js/world.js` 의 `LOOK` 표에서 코스별 색 · 구름(`cloud` 얇은 구름, `cum` 뭉게구름) · 먼 산줄기(`ridge` 높이 · 탁상지형 · 눈) · 꽃 색 · 떠다니는 것(`air`)을 고침
- 먼 산줄기와 구름은 하늘 셰이더, 바깥 산과 숲은 `mkFar`, 꽃 · 덤불 · 나무 종류는 `mkTrees` · `treeGeos`. 화질 "가볍게"에서는 꽃 · 덤불 · 숲 · 떠다니는 것이 절반 이하. 공이 부딪히는 나무 자리와 크기는 바뀌지 않음

## 퍼펙트
- 임팩트를 흰 칸 가운데 금색 줄(±0.024)에 맞추면 퍼펙트. 쉬움은 힘을 깃발 표시에 딱 맞췄을 때. 효과만 있고 거리 · 방향 계산은 그대로라 순위 기준은 바뀌지 않음
- 효과는 `js/fx.js`

## 소리
- `js/sound.js`: 소리 파일 없이 합성. 곡 6개(첫 화면 · 코스 4 · 대결)는 `SONG` 표의 화음과 가락. 효과음과 음악 크기를 따로 조절
- `GolfSound.render('m', 'title', 16)` 처럼 불러 소리를 계산해 음량을 잴 수 있음

## 실시간 대결
- 첫 화면 "실시간 대결": 접속자 목록에서 신청하거나 방을 만들고 들어감. 2~6명이 같은 코스를 동시에 치고 홀마다 함께 넘어감. 한 샷 40초
- `js/net.js` 통신(Firestore `on` 접속자 · `rm` 방 · `rm/{방}/p` 사람별 공 상태), `js/battle.js` 진행 · 상대 표시, `vendor/firestore.js` Firebase 13.5.1 묶음
- 치는 순간 방향 · 힘만 보내고 상대 화면에서 같은 물리로 다시 날림. 멈춘 자리는 친 사람 것이 기준
- js · css 를 고치면 `index.html` 의 `?v=` 숫자를 올릴 것

## 12월 31일에 더한 것
- `js/goals.js` 도전 과제 · 색 꾸미기 / `js/game.js` 연습 홀(learn · coach) · 경사 도우미(slopeTag) · 다시보기(replay)
- 캐릭터를 다시 뽑았을 때: `tools/vrm_pack.py` 다음에 `python tools/char_pack.py js/char_이름.js` 로 눌러 담기
- 보안 켜는 순서: Firebase 콘솔에서 익명 로그인 켜기 → `js/net.js` 의 `KEY` 에 웹 API 키 넣고 배포 → `firestore.secure.rules` 를 규칙으로 게시. 지금은 `firestore.rules` 가 게시되어 있음

## 2027년 1월 1일에 더한 것
- `js/book.js` 저장값 검사 · 통계 · 기록 내보내기와 가져오기 / `js/game.js` 퍼팅 도전(putting) · 코스 공유 주소 `?c=번호-홀수`, `?c=d`(오늘의 코스) · 자동 화질(pace)
- 시험용 `golfTest` 는 파일로 열거나 localhost 일 때만 있음
- `firestore.rules` 를 강화함(나올 수 없는 점수 · 지난 날짜 거절). **콘솔에 다시 게시해야 적용됨**
- 파일을 새로 더하면 `sw.js` 의 LIST 에도 적기

### 같은 날 두 번째
- `js/rival.js` 샷 기록(한 샷 16글자) · 컴퓨터 상대 · 고스트 · 점수 다시 계산. 치기 전에 값을 기록 눈금에 맞추므로 공 물리(`js/core.js`)를 바꾸면 옛 고스트와 순위의 ✓ 가 맞지 않게 됨
- 공유 주소: `?c=번호-홀수#g=번호~난이도~캐릭터~이름~기록`, 주간 대회 `?c=w`
- 익명 로그인 켜짐(`js/net.js` KEY 는 공개해도 되는 식별값). 게시된 규칙은 `firestore.secure.rules`
- 순위판: `rk/{9-1|3-1|day270101-1|wk2973-1}/s`, 퍼팅 `pt/{난이도}/s`
