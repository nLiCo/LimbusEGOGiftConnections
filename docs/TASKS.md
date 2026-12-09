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

### T4. 데이터 결합·아이콘 URL — 완료 (선행: T2, T3)

- 범위: `scripts/build-data.ts`, `scripts/fetch-icons.ts`, `src/data/gifts.json`
  - 실제로 더 바꾼 것: `scripts/data-fetch.ts`·`scripts/data-build.ts`(T2·T3에서 미룬 npm 스크립트 연결, 사람이 T4에 맡김), `data/raw/icons-2026-12-09.json`, 테스트 두 개, `docs/DATA.md` 3절 한 줄(아이콘 스냅샷 설명)
- 위키 항목과 클라이언트 이름을 영어 이름으로 결합하고, 아이콘 URL을 `api.php`로 50개씩 조회한다 (`docs/DATA.md` 3절).
- 결합 실패 목록을 출력하고, 실패가 있으면 이유별로 분류한다.
- 완료: 퍼즐용 48개 전부 결합·아이콘 있음, `gifts.json`에 생성 날짜와 원본 파일 이름 포함
- 결과 (2026-12-09):
  - 만든 것: `scripts/build-data.ts`(결합, 순수 함수 + `data/raw/` 읽기), `scripts/fetch-icons.ts`(아이콘 조회), `scripts/data-fetch.ts`·`scripts/data-build.ts`(스텁을 실제 연결로 바꿈), `data/raw/icons-2026-12-09.json`, `src/data/gifts.json`, 테스트 `scripts/build-data.test.ts`·`scripts/fetch-icons.test.ts`.
  - `npm run data:fetch [로컬라이즈 커밋해시]`: `fetch-wiki.ts` → `fetch-localize.ts` → `fetch-icons.ts`를 자식 프로세스로 차례로 돌린다. `npm run data:build`: 네트워크 없이 `data/raw/`의 위키(최신 날짜)·추출본(하나)·아이콘 스냅샷(최신 날짜)을 결합한다 (D-019, D-020).
  - 입력: `wiki-egogift-2026-12-09.lua`(475개) + `localize-231a8bcfc347273e7769b70ebc4f9f3e2fecaa5a.json`(576개) + `icons-2026-12-09.json`(475개). 결합 456개, 실패 19개. `gifts.json`은 456개, `generatedAt` `2026-12-09`. 두 번 만들어 바이트가 같음을 확인했다.
  - 결합 실패 이유별 개수: 이름이 여러 ID에 걸림 0, 따옴표·철자 차이 0, (MD)판 이름 없음 0, 클라이언트 추출본에 없음 19. 19개는 아래 두 구역 전부다. 로컬라이즈 저장소 HEAD가 아직 `231a8bc`이고(2026-12-09 `git ls-remote`), 받은 원본의 모든 `EGOgift*.json`에도 이 영어 이름이 없다. 클라이언트 텍스트가 올라오면 `npm run data:fetch` 후 다시 만든다.
    - `MD8 / Mirror of Sisyphe` 10개: Out-of-style Rouge Clothing, Soda Pop, Maison du Noir Slacks, Le Noir Mary Janes, Straight Pin of the King of Needleworks, Cartilage, Blanket, Blossom Scissors, Wuthering Heights, The Measure of Frost
    - `Walpurgisnacht No. 10 - The Wedge in the Wake of Dawnbreak` 9개: Role Model, Carefully-selected Medicinal Herbs, Hollow Pride, Pride of the Knight, Sword Laced with Grief, White Cravat, Black Tricorne, Backup Body Adaptation Device, Broken Spearhead
  - 클라이언트 쪽에서 결합되지 않은 ID는 120개이고 전부 9xxx 미만(스토리 던전판)이다. 9xxx는 전부 붙었다.
  - 아이콘: 위키 475개 전부 기본 이름(`imgname ?? name`)으로 URL을 받았다. 아이콘 없음(`icon: null`) 0개. T2가 넘긴 강화판 전용 imgname 6개는 기본 이름 실패 때만 쓰는 대안으로 넣었고, 2026-12-09에는 한 번도 쓰이지 않았다.
  - 위키 `nameEn`과 클라이언트 `nameEn`은 결합된 456개에서 전부 같았다. `Gift.nameEn`에는 클라이언트 값을 넣는다.
  - 확인: `npm run data:fetch -- 231a8bcfc347273e7769b70ebc4f9f3e2fecaa5a`로 연결을 돌려 봤다(짧은 해시는 아무것도 받기 전에 거절한다). 위키·추출본 스냅샷은 내용이 같았고(줄바꿈만 LF로 다시 씀) git에서 되돌렸다. 아이콘 스냅샷은 바이트가 같았다.
- 퍼즐용 48개 (T7 이관용, `src/data/gifts.json`에서 스크립트로 뽑음). 48개 모두 결합됐고 아이콘 URL이 있다. `docs/PUZZLES.md` 표와 티어·키워드·한국어 이름이 다른 것은 없다. 표의 영어 이름과 wikiKey가 다른 것은 헬스치킨 4개와 핏빛 갈기(`(MD)` 붙음), 뜨거운 육즙 다리살(둥근 따옴표 `‘`)이다.

  | 세트 | 난이도 | wikiKey | id | nameKo | tier | keyword |
  |---|---|---|---|---|---|---|
  | 1 | 0 | `Fragment of Hellfire` | 9105 | 업화 조각 | IV | burn |
  | 1 | 0 | `Fragment of Decay` | 9126 | 잠식 조각 | IV | sinking |
  | 1 | 0 | `Fragment of Inertia` | 9116 | 타성 조각 | IV | tremor |
  | 1 | 0 | `Fragment of Conceit` | 9131 | 교만 조각 | IV | poise |
  | 1 | 1 | `Bone Stake` | 9118 | 뼈 말뚝 | I | rupture |
  | 1 | 1 | `Skeletal Crumbs` | 9061 | 유골 부스러기 | II | sinking |
  | 1 | 1 | `Tangled Bones` | 9174 | 뒤엉킨 뼛조각 | II | sinking |
  | 1 | 1 | `Gathering Skulls` | 9030 | 수집하는 해골 | II | pierce |
  | 1 | 2 | `Nightvision Goggles` | 9057 | 야간투시경 | II | charge |
  | 1 | 2 | `Portable Battery Socket` | 9052 | 휴대용 전지 소켓 | II | charge |
  | 1 | 2 | `Miniature Telepole` | 9181 | 미니어처 전봇대 | II | charge |
  | 1 | 2 | `Lightning Rod` | 9072 | 피뢰침 | III | charge |
  | 1 | 3 | `Standard-duty Battery` | 9033 | 근무용 통상 배터리 | III | rupture |
  | 1 | 3 | `Thunderbranch` | 9023 | 벼락가지 | III | rupture |
  | 1 | 3 | `Barbed Lasso` | 9047 | 가시 올가미 | II | rupture |
  | 1 | 3 | `Smoking Gunpowder` | 9117 | 유연 화약 | II | rupture |
  | 2 | 0 | `Rebate Token` | 9185 | 리베이트 토큰 | II | none |
  | 2 | 0 | `New Release Pamphlet` | 9186 | 신상품 팜플렛 | II | none |
  | 2 | 0 | `Special Catalogue` | 9187 | 특별 카탈로그 | II | none |
  | 2 | 0 | `Pre-order Discount` | 9188 | 사전 예약 할인권 | III | none |
  | 2 | 1 | `Broken Revolver` | 9064 | 부서진 리볼버 | I | rupture |
  | 2 | 1 | `Broken Glasses` | 9423 | 깨진 안경 | II | none |
  | 2 | 1 | `Broken Compass` | 9095 | 고장난 나침반 | III | sinking |
  | 2 | 1 | `Broken Violin` | 9431 | 부서진 바이올린 | III | none |
  | 2 | 2 | `Punctured Memory` | 9147 | 구멍난 기억 | IV | pierce |
  | 2 | 2 | `Sundered Memory` | 9142 | 잘려나간 기억 | IV | slash |
  | 2 | 2 | `Crushed Memory` | 9152 | 바스라진 기억 | IV | blunt |
  | 2 | 2 | `Lunar Memory` | 9083 | 달의 기억 | V | none |
  | 2 | 3 | `Recollection of a Certain Day` | 9177 | 어느 날의 기억 | II | poise |
  | 2 | 3 | `Reminiscence` | 9179 | 추억 | III | poise |
  | 2 | 3 | `Pendant of Nostalgia` | 9063 | 추억의 펜던트 | I | poise |
  | 2 | 3 | `Four-leaf Clover` | 9056 | 네잎클로버 | III | poise |
  | 3 | 0 | `Voodoo Doll` | 9035 | 저주 인형 | I | none |
  | 3 | 0 | `Old Wooden Doll` | 9129 | 낡은 목각 인형 | II | poise |
  | 3 | 0 | `Little and To-be-Naughty Plushie` | 9029 | 작고 나쁠 인형 | II | bleed |
  | 3 | 0 | `Jolly Plushie` | 9765 | 기쁜 봉제인형 | IV | poise |
  | 3 | 1 | `Rusted Muzzle` | 9089 | 녹슨 입마개 | I | bleed |
  | 3 | 1 | `Arrested Hymn` | 9106 | 억류된 찬송 | I | bleed |
  | 3 | 1 | `Awe` | 9108 | 경외심 | II | bleed |
  | 3 | 1 | `Bloody Mist` | 9090 | 피안개 | IV | bleed |
  | 3 | 2 | `Hot ‘n Juicy Drumstick (MD)` | 9701 | 뜨거운 육즙 다리살 | III | burn |
  | 3 | 2 | `Dry-to-the-Bone Breast (MD)` | 9702 | 목이 뻑뻑 가슴살 | III | rupture |
  | 3 | 2 | `Tango Marinade (MD)` | 9703 | 탱고 닭양념장 | III | none |
  | 3 | 2 | `Contaminated Needle & Thread (MD)` | 9704 | 오염된 실과 바늘 | II | bleed |
  | 3 | 3 | `Phlebotomy Pack` | 9004 | 혈액 포집팩 | I | none |
  | 3 | 3 | `Bloody Gadget` | 9010 | 블러디 가젯 | I | none |
  | 3 | 3 | `Blood-red Mane (MD)` | 9414 | 핏빛 갈기 | II | none |
  | 3 | 3 | `Blood, Sweat, and Tears` | 9015 | 고혈 | II | tremor |

- T7·T12에 넘길 것:
  - `gifts.json`은 약 330KB다(`descKo` 포함). T7은 번들에 퍼즐에 쓰인 기프트만 넣는다.
  - 커밋된 `gifts.json`이 `data/raw/` 최신 스냅샷으로 다시 만든 결과와 같은지 테스트가 본다(`build-data.test.ts`). 새로 받으면 `npm run data:build`를 같이 돌린다. 결합 개수(456·19)를 고정한 테스트는 2026-12-09 파일 이름을 직접 지정해서 새 날짜 스냅샷을 받아도 그대로다. 단 로컬라이즈 추출본은 하나만 두므로(D-016) 새로 받으면 그 테스트의 파일 이름과 개수를 고친다.
  - T12는 `buildGiftData`에서 `Gift` 객체를 만든 뒤 `themePack`·`fusionOf`를 붙이면 된다. 필드 순서는 DATA.md 5절이다(`icon`, `descKo` 다음).

### T7. 기존 3세트 이관 — 완료 (선행: T4, T5, T6)

- 범위: `puzzles/01-gamjeon.json`, `puzzles/02-manggajin.json`, `puzzles/03-pi.json`, UI가 `puzzles/`를 읽게 연결
- `docs/PUZZLES.md`의 세 세트를 옮긴다. 세트 2의 라벨을 '상점·보상 기프트'로 고친다. `no`는 1·2·3.
- 헬스치킨 묶음은 T12 전이라 `members` 판정으로 쓴다 (D-011). 근거로 헬스치킨 테마팩 위키 문서 주소를 PR에 적는다.
- UI가 `puzzles/`와 `src/data/gifts.json`을 읽게 연결한다. 번들에는 퍼즐에 쓰인 기프트만 들어가게 한다 (`gifts.json` 전체를 넣지 않는다).
- 각 퍼즐을 `--stamp`로 찍는다.
- 완료: `puzzles:check` 통과, UI에서 세 세트가 아이콘과 함께 플레이됨, 프로토타입과 같은 세트를 나란히 놓고 카드·라벨·해설이 같음 (세트 2 라벨 제외)
- 결과 (2026-12-09):
  - 만든 것: `puzzles/01-gamjeon.json`·`02-manggajin.json`·`03-pi.json`(no 1·2·3, 세 파일 모두 `verifiedAt` 2026-12-09로 찍음), `scripts/vite-puzzle-gifts.ts`(번들용 Vite 플러그인, D-021)와 테스트, `src/virtual-modules.d.ts`, `src/puzzles.test.ts`(프로토타입 대조·힌트 두 장 검사). 고친 것: `src/main.ts`, `vite.config.ts`(플러그인 등록), `src/game/resolve.ts`·`resolve.test.ts`(`puzzleHash`를 `src/puzzle/hash.ts`에서 가져옴, 임시 해시 테스트는 `hash.test.ts`와 겹쳐 뺌). 지운 것: `src/fixtures/sample-puzzle.ts`·`.test.ts`, `src/game/puzzle-hash.ts`.
  - 해시 함수가 바뀌어(FNV-1a → cyrb53) T6 임시 데이터로 저장된 진행은 세트별로 초기화된다. 세트 id가 같아 저장 키 자체는 그대로다.
  - 판정 규칙: 라벨이 키워드·티어·이름인 묶음은 그 조건(`keyword`, `tier`+`nameHas`, `nameHas`+`tierMin`, `nameHas`), 의미 묶음(뼈다귀, 상점·보상, 부서지고 깨지고 고장난 것, 헬스치킨)은 `members`다. '이름엔 피, 출혈은 아님'은 `notKeyword: bleed` + `members`. `loose`에 넣은 함정 후보: 조각 묶음 `nameHas: 조각`(뒤엉킨 뼛조각), 충전 묶음 전기 이름 6개(근무용 통상 배터리·벼락가지), 부서진 것 묶음 바스라진 기억, 기억 묶음 `nameHas: 기억`(어느 날의 기억), 피 묶음 피안개. 뼈 말뚝(파열)·작고 나쁠 인형·오염된 실과 바늘(출혈)은 엄격 조건에서 이미 다른 묶음에 걸려 5개 이상 겹침 함정이 된다.
  - 묶음 안 카드 순서 (D-014 힌트, D-022): 프로토타입 순서에서 바꾼 묶음은 셋이다. 세트 1 뼈다귀 `Skeletal Crumbs, Gathering Skulls, Bone Stake, Tangled Bones`(뼈 말뚝은 파열이라 함정), 세트 1 파열 `Barbed Lasso, Smoking Gunpowder, Standard-duty Battery, Thunderbranch`, 세트 2 호흡 `Reminiscence, Pendant of Nostalgia, Four-leaf Clover, Recollection of a Certain Day`. 나머지는 프로토타입 순서 그대로다.
  - 라벨 근거: 상점·보상 기프트는 `descKo`로 확인했다. 리베이트 토큰 "상점에서 강화 진행 시, 20% 확률로 소모한 비용을 돌려받음", 신상품 팜플렛 "상점에서 새로고침 진행 시, 20% 확률로 소모한 비용을 돌려받음", 특별 카탈로그 "전투 보상 카드 등장 수 +1", 사전 예약 할인권 "상점에서 일반 새로 고침 비용 30% 감소". 헬스치킨은 위키 https://limbuscompany.wiki.gg/wiki/Hell%27s_Chicken_Theme_Pack 의 "Unique E.G.O Gifts" 절에 네 기프트가 모두 있다(2026-12-09 확인. 같은 절에 Sharp Needle & Thread도 있다). 테마팩 한국어 이름은 추출본 `themePacks["1101"]` = `헬스치킨`.
  - 세트 3 '이름엔 피, 출혈은 아님'은 이름에 글자 '피'가 든 것이 핏빛 갈기뿐이지만(혈액·블러디·고혈) 뜻으로 피라서 그대로 둔다. 사람이 리뷰에서 정했다 (2026-12-09). 세트 1 뼈다귀 해설 '이름이 전부 뼈'(유골·해골)도 같은 기준이다.
  - `puzzles:check`: 세 세트 통과. 경고는 세트 3의 죄악 4개 겹침 둘(나태: 기쁜 봉제인형·억류된 찬송·피안개·고혈 / 색욕: 탱고 닭양념장·오염된 실과 바늘·블러디 가젯·핏빛 갈기)로 `docs/PUZZLES.md`에 적힌 것과 같다.
  - 번들: `npm run build` 결과 JS 29.20 kB(gzip 9.07 kB). 기프트 48개만 들어가고 `descKo`는 없다(`gifts.json`은 341 KB).
  - 화면 확인: 개발 서버를 Orca 내장 브라우저 360px 폭에서 띄워 세 세트 모두 카드 16장·아이콘 16개가 뜨는 것, 끝까지 풀리는 것(세트 2는 오답 한 번 포함), 가로 넘침 없음(문서 `scrollWidth` = `clientWidth`, 요소 오른쪽 끝 최대 345px, 세로 스크롤바 15px 제외), 콘솔 오류 없음을 확인했다.
  - T12가 알 것: 세트 3 헬스치킨 묶음(`groups[2]`)의 `predicate.strict`를 `{ "themePack": "헬스치킨" }`으로 바꾸고 다시 찍는다. `members` 순서는 건드리지 않는다(D-009).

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
