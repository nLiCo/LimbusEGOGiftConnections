# 림버스 기프트 커넥션

림버스 컴퍼니 거울 던전의 E.G.O 기프트 16개를, 공통점 있는 4개씩 네 묶음으로 나누는 커넥션(NYT Connections) 스타일 웹 퍼즐 게임. 비공식 팬 프로젝트다.

핵심 재미는 "이름만 보면 짐작만 되고, 게임 지식(출처·효과·키워드)으로 확정해야 하는 묶음"과, 이름으로 다른 묶음인 척하는 함정이다.

## 플레이

- 주소: https://nlico.github.io/LimbusEGOGiftConnections/ (GitHub Pages)
- 아이콘은 위키에서 바로 불러오므로 인터넷 연결이 필요하다.

## 현재 상태

- 채팅에서 만든 단일 HTML 프로토타입이 `prototype/index.html`에 있다 (퍼즐 3세트, 아이콘은 위키 핫링크). 브라우저로 바로 열린다.
- 이 저장소는 그 프로토타입을 데이터 파이프라인·검증기·세트 확장이 가능한 프로젝트로 키우는 출발점이다.

## 문서 지도

| 파일 | 내용 |
|---|---|
| `AGENTS.md` | 모든 코딩 에이전트가 따르는 작업 규칙 (Codex, OpenCode 등이 읽음) |
| `CLAUDE.md` | Claude Code용. `AGENTS.md`를 불러오고 Claude 전용 규칙만 덧붙임 |
| `docs/PRD.md` | 무엇을 만드는지, MVP 범위, 범위 밖 |
| `docs/DATA.md` | 데이터 출처, 수집·결합 방법, 데이터 스키마 |
| `docs/PUZZLE_DESIGN.md` | 좋은 퍼즐의 기준과 검증기가 강제하는 규칙 |
| `docs/PUZZLES.md` | 검증된 세트 3개와 다음 세트 후보 |
| `docs/TASKS.md` | Orca 워크트리 단위로 쪼갠 작업 목록과 순서 |
| `docs/DECISIONS.md` | 결정 기록과 아직 안 정한 것 |

## Orca에서 시작하기

1. (완료) 이 폴더에서 `git init` 후 문서만 담아 첫 커밋을 만든다. Orca 워크트리는 git 저장소가 있어야 만들어진다.
2. Orca에 이 폴더를 저장소로 등록한다.
3. `docs/TASKS.md`의 T1(스캐폴딩)을 워크트리 하나에서 먼저 끝낸다. 그다음 2단계 작업들은 워크트리를 나눠 병렬로 돌린다.
4. T1이 끝나면 Orca Settings → Repository의 "워크트리 생성 시 자동 실행 명령"에 `npm install`을 넣는다.

## 배포

- `.github/workflows/deploy.yml`이 `main`에 push될 때마다 돈다. Actions 탭에서 손으로 돌릴 수도 있다 (`workflow_dispatch`).
- 순서: `npm ci` → `npm run typecheck` → `npm test` → `npm run puzzles:check` → `npm run build` → GitHub Pages 배포. 검사가 하나라도 실패하면 배포하지 않는다. CI는 Node 22를 쓴다 (D-012, D-034).
- 빌드 결과는 하위 경로 `/LimbusEGOGiftConnections/`를 기준으로 만든다 (`vite.config.ts`의 `base`, D-033). `npm run dev`는 루트(`http://localhost:5173/`)에서 뜬다.
- 배포본을 로컬에서 미리 보려면 `npm run build` 뒤 `npm run preview`를 하고 `http://localhost:4173/LimbusEGOGiftConnections/`를 연다.
- 처음 한 번 저장소 설정이 필요하다: 저장소를 공개로 바꾸고, Settings → Pages → Source를 "GitHub Actions"로 둔다. Pages를 켜기 전에 돈 실행은 `configure-pages` 단계에서 실패하니, 켠 뒤 Actions 탭에서 다시 돌린다.

## 출처 표기

- 기프트 티어·키워드·죄악 속성·아이콘: [Limbus Company Wiki](https://limbuscompany.wiki.gg/)
- 한국어 기프트 이름: 게임 클라이언트 텍스트 ([LocalizeLimbusCompany](https://github.com/LocalizeLimbusCompany/LocalizeLimbusCompany) 저장소의 KR 폴더)
- 림버스 컴퍼니와 모든 게임 자산의 권리는 Project Moon에 있다.
- 이 프로젝트는 비공식 비상업 팬 프로젝트다. 광고·결제·후원 링크를 두지 않는다 (D-031).
- 권리자가 요청하면 내린다. 요청은 저장소 [Issues](https://github.com/nLiCo/LimbusEGOGiftConnections/issues)로 받는다.
