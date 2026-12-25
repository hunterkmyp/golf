# 바람골 골프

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
- `js/golfer.js`: 캐릭터 네 명(솔이 · 단이 · 바다 · 노을, 모두 성인 프로 골퍼이고 이 게임을 위해 만든 인물). `CAST` 표에서 머리 · 눈 색 · 옷을 고침
- 만화풍 명암과 테두리선, 표정 4가지(보통 · 눈 감음 · 웃음 · 시무룩), 바람에 흔들리는 머리채
- 자동이면 고원 = 솔이, 단풍 = 단이, 해안 = 바다, 협곡 = 노을. 능력 차이는 없음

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
