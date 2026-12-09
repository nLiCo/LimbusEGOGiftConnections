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
3단계    T4 데이터 결합·아이콘 ──► T7 기존 3세트 이관 ──┐
           └──► T12 테마팩·융합 출처 ─────────────────┴► T8 새 세트
4단계  T9 배포 · T10 힌트 · T11 데일리 (사람이 우선순위 결정)
```

- 2단계에서는 T2를 가장 먼저 띄운다. Node로 위키를 받을 수 있는지가 가장 큰 미확인이고, 막히면 T4 전체가 밀린다.
- 프로토타입은 `prototype/index.html`에 있다. 동작·문구·스타일의 기준이다. 이관이 끝나도 지우지 않는다 (T6·T7 대조용).

## 1단계

### T1. 스캐폴딩 — 완료

- 범위: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest` 설정, `.gitignore`, `src/main.ts`(빈 화면), `src/types.ts`, `src/keys.ts`, `scripts/`·`puzzles/`·`data/raw/`·`src/data/` 폴더
- `src/types.ts`는 `docs/DATA.md` 5절 스키마를 그대로 옮긴다 (`Gift`, `GiftData`, `Condition`, `Predicate`, `Puzzle`, `PuzzleGroup`, `SetProgress`, `SavedState`). 2단계 작업들이 이 파일을 공유하므로 여기서 확정한다.
- 따옴표 정규화·소문자 비교 함수 `normalizeKey`도 `src/types.ts` 옆 `src/keys.ts`에 둔다. T2·T3·T4·T5·T7이 같은 함수를 쓴다.
- Vite가 `src/` 밖의 `puzzles/*.json`을 가져올 수 있게 설정한다 (T7에서 `import.meta.glob` 사용 예정).
- `AGENTS.md`의 명령표에 있는 npm 스크립트 이름을 만든다 (내용이 아직 없으면 "미구현"을 출력하고 종료 코드 1).
- 완료: `npm run typecheck`, `npm test`(빈 테스트), `npm run build` 통과

## 2단계 (병렬)

### T2. 위키 모듈 수집·파싱 — 완료 (선행: T1)

- 결과 (2026-12-09): Node 기본 `fetch`로 200을 받았다. `scripts/fetch-wiki.ts`, `scripts/parse-wiki.ts`(`parseWikiEgoGift`, `stripWikiMarkup`, 출력 타입 `WikiGift`), `data/raw/wiki-egogift-2026-12-09.lua`. 기본 항목 728개, 규칙 적용 후 475개 (D-015). `data-fetch.ts` 연결은 T3과 함께 한다.
- T4에 넘길 것: 파서는 `+`판을 버리므로 `+`판에만 있는 `imgname`은 출력에 없다. 기본판과 다른 경우가 6개다 (`Hellterfly’s Dream`→`Hellterfly's Dream`, `Sour Liquor Aroma`→`Sour Liquid Aroma`, `Temporal Bridle`→`Tangled Bundle`, `Plume of Proof`→`Plue of Proof`, `Mask of the Parade (MD)`→`Mask of the Parade (MD)`, `Contempt of the Gaze of Contempt`→`Contempt of the Gaze of the Contempt`). 위키 오타로 보이는 것도 있어 상속하지 않았다. 아이콘 조회가 실패하면 이 이름을 확인한다.

- 범위: `scripts/fetch-wiki.ts`, `scripts/parse-wiki.ts`, `data/raw/wiki-egogift-<날짜>.lua`, 테스트
- 사용자 PC의 Node로 `?action=raw`가 받아지는지 먼저 확인한다. 막히면 브라우저 콘솔용 받기 스크립트와 저장 방법을 `docs/DATA.md`에 적는다.
- 파서는 `docs/DATA.md` 1절 규칙을 따른다: 강화판·Legacy 구역·티어 없는 항목 제외, `(MD)` 처리, 따옴표 정규화, 설명의 위키 틀 제거 함수
- 완료: 기본 항목 수가 700개 이상, 아래 표본이 일치하는 테스트
  - Fragment of Hellfire = IV / Burn / lust
  - Sundered Memory = IV / Slash / pride
  - Crystallized Blood = II / Bleed / wrath
  - Jolly Plushie = IV / Poise / sloth
  - Hot ‘n Juicy Drumstick (MD) = III / Burn / wrath

### T3. 클라이언트 이름·ID 결합 — 완료 (선행: T1)

- 범위: `scripts/fetch-localize.ts`, `scripts/names.ts`, `data/raw/localize-<커밋해시>.json`, 테스트
- LocalizeLimbusCompany를 얕게 받아 `KR/EGOgift*.json`, `EN/EGOgift*.json`, `KR/MirrorDungeonTheme-*.json`만 가져온다 (sparse checkout 권장). 받은 원본은 `data/cache/`에만 두고 커밋하지 않는다. 필요한 필드만 뽑은 추출본을 커밋한다 (D-013).
- `docs/DATA.md` 2절 규칙: BOM, MirrorDungeon 파일 우선, 9xxx ID 우선, 강화판 제외
- 출력: `id → { nameKo, nameEn, descKo }`, 테마팩 `id → 한국어 이름`
- 완료: `Blood, Sweat, and Tears → 9015 → 고혈`, `White Gossypium → 9020 → 흰 목화` 테스트 통과

### T5. 퍼즐 검증기 — 완료 (선행: T1)

- 범위: `scripts/puzzles-check.ts` (D-012), `src/puzzle/validate.ts`, `src/puzzle/hash.ts`, 테스트
- `docs/PUZZLE_DESIGN.md`의 규칙 1~7, "규칙의 정확한 뜻", `predicate` 형식, `--stamp`를 구현한다.
- 퍼즐의 `members`는 wikiKey다 (D-008). `normalizeKey`로 찾는다.
- 퍼즐 해시 함수 `puzzleHash(puzzle)`도 여기서 만든다 (`src/puzzle/hash.ts`). T6이 진행 저장에 쓴다. 해시 대상은 `groups[i].members`(묶음 순서 포함)뿐이다 (D-009). 라벨·해설·제목을 고쳐도 해시가 같아야 한다.
- 데이터가 아직 없으니 테스트는 손으로 만든 가짜 기프트 16개로 쓴다: 정답이 하나인 경우, 둘인 경우, 우연한 4개 묶음이 있는 경우, 스냅샷과 현재값이 다른 경우(키워드만 바뀜, 한국어 이름만 바뀜 각각), wikiKey를 못 찾는 경우.
- 완료: 다섯 경우를 각각 통과·실패·실패·실패·실패로 판정. `--stamp`가 `verifiedAt`·`snapshot`만 바꾸고 나머지 필드와 순서는 그대로 둠

### T6. 게임 UI — 완료 (선행: T1)

- 범위: `src/` 아래 UI 파일(`src/puzzle/` 제외), `src/styles.css`, `src/fixtures/sample-puzzle.ts`(임시 데이터)
- `prototype/index.html`을 모듈로 나눠 옮긴다. CSS·문구·동작은 그대로 쓰고, 아래만 바꾼다.
  - 진행 저장을 D-009 구조(`SavedState`)로 바꾼다. 카드 id는 `Gift.id`, 세트 키는 `Puzzle.id`, 퍼즐 해시가 다르면 그 세트만 초기화. 저장 키는 상수 (`limbus-gift-connections-v2`)
  - 공유 문구 번호는 `Puzzle.no`
  - `window.claude.hot` 관련 코드는 뺀다
- 임시 데이터는 `src/types.ts`의 `Puzzle` + `Gift` 형식으로 만든다. wikiKey → `Gift` 찾기는 임시 함수로 두고 T7에서 실제 데이터로 바꾼다.
- `puzzleHash`는 T5가 만든다. T5가 안 끝났으면 같은 시그니처의 임시 함수를 두고 T7에서 바꾼다.
- 완료: 360·400·760px에서 가로 스크롤 없음, 정답·오답·하나 차이·중복 제출·패배·새로고침 복원·세트 추가 뒤 기존 진행 유지·퍼즐 수정 뒤 그 세트만 초기화 흐름이 Vitest + DOM 테스트(또는 Playwright)로 확인됨
- 결과 (T7이 알아 둘 것):
  - 진입점은 `mount(root, { puzzles, gifts })` (`src/ui/app.ts`). `src/main.ts`가 `SAMPLE_PUZZLES`·`SAMPLE_GIFTS`를 넘긴다. T7은 이 두 인자와 `puzzleHash` import(`src/game/puzzle-hash.ts` 임시 구현 → `src/puzzle/hash.ts`)만 바꾸면 된다. `findGift`/`resolvePuzzle`은 `src/game/resolve.ts`.
  - `src/fixtures/sample-puzzle.ts`는 프로토타입 세 세트다. 프로토타입에 없는 값(id 음수, wikiKey·nameEn `fixture:` 접두, sin `wrath`)은 가짜다. `sample-puzzle.test.ts`가 프로토타입과 내용이 같은지 대조한다. T7 뒤 지운다.
  - 키워드 한국어 표기는 `src/game/labels.ts`의 `KEYWORD_KO`. 영어 키워드와의 대응 11개는 `docs/DATA.md` 4절 표와 대조했다. 세 세트 48개 기프트의 실제 티어·키워드는 `gifts.json`과 대조하지 않았으니 T7에서 프로토타입과 맞춰 본다.
  - 풀 수 없는 퍼즐(wikiKey 못 찾음, 4×4 아님)은 `console.error` 후 그 세트만 뺀다. 게임 전체를 막지 않는다 (D-018).
  - 저장본은 현재 목록에 없는 세트도 지우지 않고 들고 간다 (D-018). 해시가 다르거나 모양이 틀린 진행만 그 세트를 초기화한다 (`src/game/storage.ts`).
  - 360·400·760px 확인은 Orca 내장 브라우저에서 세트 3개 × (초기·전부 정답·패배)로 했다. 요소 오른쪽 끝도 쟀다 (body `overflow-x:clip`이 `scrollWidth`에 넘침을 숨길 수 있어서).
  - DOM 테스트에 happy-dom을 devDependencies에 추가했다.

## 3단계

### T4. 데이터 결합·아이콘 URL — 대기 (선행: T2, T3)

- 범위: `scripts/build-data.ts`, `scripts/fetch-icons.ts`, `src/data/gifts.json`
- 위키 항목과 클라이언트 이름을 영어 이름으로 결합하고, 아이콘 URL을 `api.php`로 50개씩 조회한다 (`docs/DATA.md` 3절).
- 결합 실패 목록을 출력하고, 실패가 있으면 이유별로 분류한다.
- 완료: 퍼즐용 48개 전부 결합·아이콘 있음, `gifts.json`에 생성 날짜와 원본 파일 이름 포함

### T7. 기존 3세트 이관 — 대기 (선행: T4, T5, T6)

- 범위: `puzzles/01-gamjeon.json`, `puzzles/02-manggajin.json`, `puzzles/03-pi.json`, UI가 `puzzles/`를 읽게 연결
- `docs/PUZZLES.md`의 세 세트를 옮긴다. 세트 2의 라벨을 '상점·보상 기프트'로 고친다. `no`는 1·2·3.
- 헬스치킨 묶음은 T12 전이라 `members` 판정으로 쓴다 (D-011). 근거로 헬스치킨 테마팩 위키 문서 주소를 PR에 적는다.
- UI가 `puzzles/`와 `src/data/gifts.json`을 읽게 연결한다. 번들에는 퍼즐에 쓰인 기프트만 들어가게 한다 (`gifts.json` 전체를 넣지 않는다).
- 각 퍼즐을 `--stamp`로 찍는다.
- 완료: `puzzles:check` 통과, UI에서 세 세트가 아이콘과 함께 플레이됨, 프로토타입과 같은 세트를 나란히 놓고 카드·라벨·해설이 같음 (세트 2 라벨 제외)

### T12. 테마팩·융합 출처 데이터 — 대기 (선행: T4)

- 범위: `scripts/fetch-sources.ts`, `scripts/parse-sources.ts`, `data/raw/` 새 스냅샷, `scripts/build-data.ts`의 결합 부분, 테스트
- 위키 `<이름> Theme Pack` 문서에서 테마팩 고유 기프트를, `Module:EgoGiftList/data`에서 융합 레시피를 뽑아 `Gift.themePack`·`fusionOf`를 채운다 (`docs/DATA.md` 출처 표). 테마팩 한국어 이름은 `KR/MirrorDungeonTheme-*.json`.
- 먼저 두 원본의 구조를 확인해 `docs/DATA.md`에 적는다 (지금은 미확인).
- 완료: 헬스치킨 = 뜨거운 육즙 다리살·목이 뻑뻑 가슴살·탱고 닭양념장·오염된 실과 바늘 포함, `docs/PUZZLES.md`의 융합 레시피 6개가 데이터와 일치하는지 표로 보고. 세트 3 헬스치킨 묶음을 `themePack` 판정으로 바꾸고 `puzzles:check` 통과

### T8. 새 세트 3개 — 대기 (선행: T7, T12)

- 범위: `puzzles/` 새 파일 3개, `docs/PUZZLES.md` 갱신
- 지식형 묶음(출처·효과) 위주. 후보는 `docs/PUZZLES.md` 아래쪽
- 효과·출처 라벨은 근거(설명문 문장, 위키 문서)를 PR에 적는다.
- 완료: `puzzles:check` 통과, 사람이 직접 한 판씩 풀어 보고 승인

## 4단계 (사람이 고른 뒤 시작)

- T9. 배포 — `docs/DECISIONS.md` O-1 결정 후
- T10. 힌트 (같은 묶음 카드 두 장 공개, D-014) — `SetProgress` 필드 추가는 시작 때 사람 확인
- T11. 데일리 모드 — 날짜로 세트 고정, 세트가 충분히 쌓인 뒤
