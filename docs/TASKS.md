# 작업 목록

Orca 워크트리 하나에 작업 하나를 맡긴다. 같은 단계의 작업은 서로 파일이 겹치지 않게 나눠 두었으니 병렬로 돌려도 된다. 상태는 `대기 / 진행 / 완료 / 막힘` 중 하나로 갱신한다.

## 진행 순서

```
1단계  T1 스캐폴딩
          │
2단계  ┌───┼────────┬────────┐
       T2  T3       T5       T6
       위키 이름·ID  검증기    게임 UI(임시 데이터)
       └─┬─┘
3단계    T4 데이터 결합·아이콘 ──► T7 기존 3세트 이관 ──► T8 새 세트
4단계  T9 배포 · T10 힌트 · T11 데일리 (사람이 우선순위 결정)
```

## 1단계

### T1. 스캐폴딩 — 대기

- 범위: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest` 설정, `.gitignore`, `src/main.ts`(빈 화면), `src/types.ts`, `scripts/`·`puzzles/`·`data/raw/`·`src/data/` 폴더
- `src/types.ts`는 `docs/DATA.md` 5절 스키마를 그대로 옮긴다. 2단계 작업들이 이 파일을 공유하므로 여기서 확정한다.
- `AGENTS.md`의 명령표에 있는 npm 스크립트 이름을 만든다 (내용이 아직 없으면 "미구현"을 출력하고 종료 코드 1).
- 완료: `npm run typecheck`, `npm test`(빈 테스트), `npm run build` 통과

## 2단계 (병렬)

### T2. 위키 모듈 수집·파싱 — 대기 (선행: T1)

- 범위: `scripts/fetch-wiki.ts`, `scripts/parse-wiki.ts`, `data/raw/wiki-egogift-<날짜>.lua`, 테스트
- 사용자 PC의 Node로 `?action=raw`가 받아지는지 먼저 확인한다. 막히면 브라우저 콘솔용 받기 스크립트와 저장 방법을 `docs/DATA.md`에 적는다.
- 파서는 `docs/DATA.md` 1절 규칙을 따른다: 강화판·Legacy 구역·티어 없는 항목 제외, `(MD)` 처리, 따옴표 정규화, 설명의 위키 틀 제거 함수
- 완료: 기본 항목 수가 700개 이상, 아래 표본이 일치하는 테스트
  - Fragment of Hellfire = IV / Burn / lust
  - Sundered Memory = IV / Slash / pride
  - Crystallized Blood = II / Bleed / wrath
  - Jolly Plushie = IV / Poise / sloth
  - Hot ‘n Juicy Drumstick (MD) = III / Burn / wrath

### T3. 클라이언트 이름·ID 결합 — 대기 (선행: T1)

- 범위: `scripts/fetch-localize.ts`, `scripts/names.ts`, `data/raw/localize-<커밋해시>/`, 테스트
- LocalizeLimbusCompany를 얕게 받아 `KR/EGOgift*.json`, `EN/EGOgift*.json`, `KR/MirrorDungeonTheme-*.json`만 가져온다 (sparse checkout 권장).
- `docs/DATA.md` 2절 규칙: BOM, MirrorDungeon 파일 우선, 9xxx ID 우선, 강화판 제외
- 출력: `id → { nameKo, nameEn, descKo }`, 테마팩 `id → 한국어 이름`
- 완료: `Blood, Sweat, and Tears → 9015 → 고혈`, `White Gossypium → 9020 → 흰 목화` 테스트 통과

### T5. 퍼즐 검증기 — 대기 (선행: T1)

- 범위: `scripts/check-puzzles.ts`, `src/puzzle/validate.ts`, 테스트
- `docs/PUZZLE_DESIGN.md`의 규칙 1~7과 `predicate` 형식을 구현한다.
- 데이터가 아직 없으니 테스트는 손으로 만든 가짜 기프트 16개로 쓴다: 정답이 하나인 경우, 둘인 경우, 우연한 4개 묶음이 있는 경우.
- 완료: 세 경우를 각각 통과·실패·실패로 판정

### T6. 게임 UI — 대기 (선행: T1)

- 범위: `src/` 아래 UI 파일, `src/styles.css`, `src/fixtures/sample-puzzle.ts`(임시 데이터)
- `docs/PRD.md`의 MVP 기능 전부. 데이터는 `src/types.ts` 타입의 임시 세트로 먼저 만든다.
- 상태 저장 키는 바꿀 수 있게 상수로 둔다. 진행 상태는 `{ order, solved, missed, mistakes, guesses:[{k,g}], done }` 구조 (프로토타입과 같음)
- 완료: 360·400·760px에서 가로 스크롤 없음, 정답·오답·하나 차이·중복 제출·패배·새로고침 복원 흐름이 Vitest + DOM 테스트(또는 Playwright)로 확인됨

## 3단계

### T4. 데이터 결합·아이콘 URL — 대기 (선행: T2, T3)

- 범위: `scripts/build-data.ts`, `scripts/fetch-icons.ts`, `src/data/gifts.json`
- 위키 항목과 클라이언트 이름을 영어 이름으로 결합하고, 아이콘 URL을 `api.php`로 50개씩 조회한다 (`docs/DATA.md` 3절).
- 결합 실패 목록을 출력하고, 실패가 있으면 이유별로 분류한다.
- 완료: 퍼즐용 48개 전부 결합·아이콘 있음, `gifts.json`에 생성 날짜와 원본 파일 이름 포함

### T7. 기존 3세트 이관 — 대기 (선행: T4, T5, T6)

- 범위: `puzzles/01-gamjeon.json`, `puzzles/02-manggajin.json`, `puzzles/03-pi.json`, UI가 `puzzles/`를 읽게 연결
- `docs/PUZZLES.md`의 세 세트를 옮긴다. 세트 2의 라벨을 '상점·보상 기프트'로 고친다.
- 완료: `puzzles:check` 통과, UI에서 세 세트가 아이콘과 함께 플레이됨

### T8. 새 세트 3개 — 대기 (선행: T7)

- 범위: `puzzles/` 새 파일 3개, `docs/PUZZLES.md` 갱신
- 지식형 묶음(출처·효과) 위주. 후보는 `docs/PUZZLES.md` 아래쪽
- 효과·출처 라벨은 근거(설명문 문장, 위키 문서)를 PR에 적는다.
- 완료: `puzzles:check` 통과, 사람이 직접 한 판씩 풀어 보고 승인

## 4단계 (사람이 고른 뒤 시작)

- T9. 배포 — `docs/DECISIONS.md` O-1 결정 후
- T10. 힌트 (기프트 설명 보기) — 비용 규칙 결정 후
- T11. 데일리 모드 — 날짜로 세트 고정, 세트가 충분히 쌓인 뒤
