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

### T12. 테마팩·융합 출처 데이터 — 완료 (선행: T4)

- 범위: `scripts/fetch-sources.ts`, `scripts/parse-sources.ts`, `data/raw/` 새 스냅샷, `scripts/build-data.ts`의 결합 부분, 테스트
- 위키 `<이름> Theme Pack` 문서에서 테마팩 고유 기프트를, `Module:EgoGiftList/data`에서 융합 레시피를 뽑아 `Gift.themePacks`·`fusionOf`를 채운다 (`docs/DATA.md` 출처 표). 테마팩 한국어 이름은 `KR/MirrorDungeonTheme-*.json`.
- 먼저 두 원본의 구조를 확인해 `docs/DATA.md`에 적는다.
- 완료: 헬스치킨 = 뜨거운 육즙 다리살·목이 뻑뻑 가슴살·탱고 닭양념장·오염된 실과 바늘 포함, `docs/PUZZLES.md`의 융합 레시피 6개가 데이터와 일치하는지 표로 보고. 세트 3 헬스치킨 묶음을 `themePack` 판정으로 바꾸고 `puzzles:check` 통과 (T7이 main에 합쳐진 뒤 사람이 지시)
- 결과 (2026-12-09, 데이터 부분):
  - 만든 것
    - `scripts/fetch-sources.ts`: 받기. `npm run data:fetch`의 마지막 단계로 연결했다 (`scripts/data-fetch.ts`).
    - `scripts/parse-sources.ts`: 파싱.
    - `scripts/build-data.ts`: `fusionOf`를 붙이고 테마팩 소속을 계산해 보고한다.
    - 스냅샷 `data/raw/wiki-egogiftlist-2026-12-09.lua`, `wiki-themepacks-2026-12-09.json`, `themepacks-en-231a8bc….json`.
    - 테스트 `parse-sources.test.ts`·`fetch-sources.test.ts`, `build-data.test.ts`에 추가.
    - 원본 구조는 `docs/DATA.md` 6절, 결정은 D-023·D-024·D-025.
  - 테마팩 이름 잇기: 위키 문서에는 클라이언트 id가 없다. 클라이언트 `EN/MirrorDungeonTheme-1.json`의 영어 이름이 위키 틀 `name`과 117개 모두 하나씩 맞아, 이것을 키로 쓴다 (D-023). 못 이은 5개는 클라이언트에 아직 없는 MD8·발푸르기스 테마팩이다.
  - `gifts.json`이 바뀐 내용
    - `sources`에 스냅샷 3개가 추가됐다.
    - 58개 기프트에 `fusionOf`가 붙었다.
    - 그 밖의 값과 `generatedAt`은 같다.
    - 183개 기프트에 `themePacks`가 붙었다 (테마팩 하나 129개, 둘 이상 54개).
    - 같은 입력으로 두 번 만들어 바이트가 같음을 확인했다.
  - 여러 테마팩 소속 (사람이 A안으로 결정, D-025): 한 기프트가 테마팩 여러 개의 고유 기프트일 수 있어 `Gift.themePack`(문자열)을 `themePacks`(배열)로 바꾸고, 검증기 `themePack` 조건은 포함 여부로 바꿨다. 결합된 고유 기프트 183개 중 테마팩 하나에만 속한 것이 129개, 둘 이상에 속한 것이 54개다.
    - 대부분은 원판 + `BokGak`판이다: LCB 정기검진, 워프특급 살인사건, 시간살인시간, 20번구의 기적, 심야청소, 육참골단.
    - 서로 다른 테마팩에 걸친 것도 있다: `Entangled Fate` 7개, `WB Flask` 5개, 라만차랜드 계열 3개, `Spiderweb Entangled in Red` 4개, `Line 4` 3·4구간 등.
    - `BokGak`판은 클라이언트 id가 따로 있는 별개 테마팩이고, 고유 기프트 구성도 다르다.
    - 검토한 방법:
      - (A, 채택) `themePacks?: string[]`로 바꾸고 검증기 `themePack` 조건을 "포함"으로 바꾼다. `src/types.ts`, `src/puzzle/validate.ts`(T5), DATA.md 5절, PUZZLE_DESIGN.md 키 표를 고쳤다.
      - (B) 문자열을 유지하고 테마팩 하나에만 속한 기프트만 채운다. LCB·시계·WARP 계열이 빠진다. 검증기가 그 테마팩 판정의 다른 정답을 놓칠 수 있다.
      - (C) 문자열을 유지하고 원판·BokGak 쌍을 원판 이름 하나로 합친다. "…BokGak 고유" 라벨에서 틀린다.
  - 헬스치킨 테마팩(`1101`)의 고유 기프트는 5개다: 뜨거운 육즙 다리살, 목이 뻑뻑 가슴살, 탱고 닭양념장, 오염된 실과 바늘, 날카로운 실과 바늘(`Sharp Needle & Thread (MD)`, 9705). 테스트로 고정했다. 세트 3을 `themePack` 판정으로 바꿀 때 날카로운 실과 바늘이 판에 없으면 네 장만 맞는다.
  - 융합 레시피: 모듈의 레시피는 60개다. 58개에 `fusionOf`를 붙였고, 2개는 붙이지 못했다.
    - `Everlasting Chains of Bond`: 위키 오타 `Enh, Tattoos`. 고치지 않았다.
    - `Wuthering Heights`: 결과가 결합 실패(MD8).
  - `fusionOnly` 판정 근거: 검증기는 `fusionOf`가 비어 있지 않은지만 보면 된다. 지금 구현(`src/puzzle/validate.ts`)이 이미 그렇다.
    - `fusionOf`는 D-024 조건을 모두 만족할 때만 붙인다: 모듈 획득 경로가 융합 레시피 하나뿐, 테마팩 고유 기프트 아님, 결과·재료 전부 결합됨, 재료 분할이 하나.
    - 클라이언트 설명에는 융합 관련 문구가 없다("융합" 0건). 위키에 안 적힌 다른 경로는 이 데이터로 알 수 없으니, 퍼즐 PR에는 결과 기프트 위키 문서도 근거로 적는다.
  - `docs/PUZZLES.md` "출처: 융합으로만 나오는 기프트" 대조 (`gifts.json`의 `fusionOf`). 3개 일치, 3개 다름. PUZZLES.md는 고치지 않았다 (T8이 고친다).

    | PUZZLES.md 레시피 | wikiKey (id) | 데이터의 재료 | 판정 |
    |---|---|---|---|
    | 요리 비법 전서 = 융해된 파라핀 + 만 년 동안 끓는 솥 | `Secret Cookbook` (9157) | 융해된 파라핀 + 만 년 동안 끓는 솥 | 일치 |
    | 훔쳐온 불꽃 = 타오르는 지성 + 만년 화롯불 + 그을린 원반 | `Purloined Flame` (9158) | 타오르는 지성 + 만년 화롯불 + 그을린 원반 | 일치 |
    | 진원점 = 보석 진동자 + 흔들리는 술통 | `Epicenter` (9166) | 보석 진동자 + 흔들리는 술통 | 일치 |
    | 캐스크 스피리츠 = 추억의 펜던트 + 어느 날의 기억 | `Cask Spirits` (9180) | 데블스 셰어 + 엔젤스 컷 + 엔도르핀 키트 | 다름. 적힌 재료는 추억(`Reminiscence`, 9179)의 레시피 |
    | 기쁜 봉제인형 = 포장용 상자 + 포장용 끈 | `Jolly Plushie` (9765) | 털방울 모자 + 거대한 선물 보따리 + 슬픈 봉제인형 | 다름. 적힌 재료는 선물(`Gift`, 9764)의 레시피 |
    | 과충전된 배터리 = 생체 발전형 배터리 + 의체관절 서보모터 | `Overcharged Battery` (9741) | 생체 발전형 배터리 + 결정화된 혈액 | 다름. 적힌 재료는 자율 작동식 관절(`Automated Joints`)의 레시피 |

  - T7이 알아 둘 것: 기존 세트에도 융합 관계가 있다.
    - 세트 2 3단계 묶음: 추억은 같은 묶음의 추억의 펜던트 + 어느 날의 기억으로 만든다. 추억과 네잎클로버는 복주머니의 재료다.
    - 세트 3: 기쁜 봉제인형·피안개(연기와 철조망 + 녹슨 입마개 + 치성)가 융합 결과다. 녹슨 입마개는 같은 세트에 있다.
    - 묶음 판정에는 영향이 없다. 해설·함정을 쓸 때 참고한다.
  - PUZZLES.md 테마팩 후보 4계열의 실제 소속 (T8용, `build-data`의 테마팩 소속 보고에서 스크립트로 뽑음). "소속 테마팩"은 그 기프트를 고유 기프트로 둔 테마팩이다. 융합 결과는 어느 테마팩의 고유 기프트도 아니다.

    | 계열 | 기프트 | wikiKey | id | 티어 | 키워드 | 소속 테마팩 | 융합 결과면 재료 | 재료로 쓰이는 융합 |
    |---|---|---|---|---|---|---|---|---|
    | LCB | 점화 장갑 | `Combustion Gloves` | 9772 | III | burn | LCB 정기검진, LCB 정기검진 BokGak | — | — |
    | LCB | 가시 전투화 | `Spiked Combat Boots` | 9773 | III | rupture | LCB 정기검진, LCB 정기검진 BokGak | — | — |
    | LCB | 재점화 플러그 | `Re-ignition Plug` | 9774 | III | burn | LCB 정기검진, LCB 정기검진 BokGak | — | — |
    | LCB | 강화제 Mk.4 | `Enhancer Mk.4` | 9775 | III | rupture | LCB 정기검진, LCB 정기검진 BokGak | — | — |
    | LCB | 잔불 | `Embers` | 9776 | III | burn | LCB 정기검진, LCB 정기검진 BokGak | — | — |
    | LCB | 잔가지 | `Twigs` | 9777 | III | rupture | LCB 정기검진, LCB 정기검진 BokGak | — | — |
    | LCB | 통상 작전용 장비 | `Regular Operational Gear` | 9778 | III | none | LCB 정기검진, LCB 정기검진 BokGak | — | 고위험 작전용 장비 |
    | LCB | 작전 승인 카드 | `Operation Authorization Card` | 9779 | III | none | LCB 정기검진, LCB 정기검진 BokGak | — | 고위험 작전용 장비 |
    | LCB | 고위험 작전용 장비 | `High-risk Operational Gear` | 9780 | IV | none | — | 통상 작전용 장비 + 작전 승인 카드 | — |
    | 시계 | 은빛 시계 케이스 | `Silver Watch Case` | 9721 | II | tremor | 시간살인시간, 시간살인시간 BokGak | — | 회중시계 : 타입 L·E |
    | 시계 | 빛바랜 시계 케이스 | `Faded Watch Case` | 9722 | II | tremor | 시간살인시간, 시간살인시간 BokGak | — | 회중시계 : 타입 Y·P |
    | 시계 | 에칭 시계침 | `Etched Clock Hands` | 9724 | II | tremor | 시간살인시간, 시간살인시간 BokGak | — | 회중시계 : 타입 L·Y |
    | 시계 | 녹슨 시계침 | `Rusted Clock Hands` | 9725 | II | tremor | 시간살인시간, 시간살인시간 BokGak | — | 회중시계 : 타입 E·P |
    | 시계 | 낙수의 잔 | `Chalice of Trickle-down` | 9726 | III | tremor | 시간살인시간, 시간살인시간 BokGak | — | — |
    | 시계 | 선불 시간 영수증 | `Prepaid Time Receipt` | 9727 | III | none | 시간살인시간, 시간살인시간 BokGak | — | — |
    | 시계 | 경고장 | `Warning Notice` | 9723 | II | none | 시간살인시간, 시간살인시간 BokGak | — | — |
    | 시계 | 회중시계 : 타입 L | `Pocket Watch : Type L` | 9728 | IV | tremor | — | 은빛 시계 케이스 + 에칭 시계침 | — |
    | 시계 | 회중시계 : 타입 E | `Pocket Watch : Type E` | 9729 | IV | tremor | — | 은빛 시계 케이스 + 녹슨 시계침 | — |
    | 시계 | 회중시계 : 타입 Y | `Pocket Watch : Type Y` | 9730 | IV | tremor | — | 빛바랜 시계 케이스 + 에칭 시계침 | — |
    | 시계 | 회중시계 : 타입 P | `Pocket Watch : Type P` | 9731 | IV | tremor | — | 빛바랜 시계 케이스 + 녹슨 시계침 | — |
    | 20구 | 포장용 상자 | `Packaging Box` | 9762 | I | none | 20번구의 기적 BokGak | — | 선물 |
    | 20구 | 포장용 끈 | `Packaging Ribbon` | 9763 | III | none | 20번구의 기적 BokGak | — | 선물 |
    | 20구 | 선물 | `Gift` | 9764 | IV | none | — | 포장용 상자 + 포장용 끈 | — |
    | 20구 | 기쁜 봉제인형 | `Jolly Plushie` | 9765 | IV | poise | — | 털방울 모자 + 거대한 선물 보따리 + 슬픈 봉제인형 | — |
    | 20구 | 불 꺼진 랜턴 | `Snuffed Lantern` | 9759 | I | tremor | 20번구의 기적 BokGak | — | 그림자 괴물 |
    | 20구 | 불 꺼진 촛대 | `Snuffed Candlestick` | 9760 | II | none | 20번구의 기적 BokGak | — | 그림자 괴물 |
    | 20구 | 그림자 괴물 | `Shadow Monster` | 9761 | III | tremor | — | 불 꺼진 랜턴 + 불 꺼진 촛대 | — |
    | WARP | 일반석 할인 바우처 | `Economy Class Discount Voucher` | 9732 | I | none | 워프특급 살인사건, 워프특급 살인사건 BokGak | — | — |
    | WARP | 아이스크림 통조림 | `Canned Ice Cream` | 9733 | II | none | 워프특급 살인사건, 워프특급 살인사건 BokGak | — | — |
    | WARP | 결정화된 혈액 | `Crystallized Blood` | 9739 | II | bleed | 워프특급 살인사건, 워프특급 살인사건 BokGak | — | 과충전된 배터리, 하츠 파워드 쥬얼 |
    | WARP | 생체 발전형 배터리 | `Biogenerative Battery` | 9736 | II | charge | 워프특급 살인사건, 워프특급 살인사건 BokGak | — | 자율 작동식 관절, 과충전된 배터리 |

    - 테마팩별 고유 기프트 전체 (한국어 이름은 `gifts.json`):
      - LCB 정기검진: 점화 장갑, 재점화 플러그, 잔불, 가시 전투화, 강화제 Mk.4, 잔가지, 통상 작전용 장비, 작전 승인 카드
      - LCB 정기검진 BokGak: 위 8개 + 시험 추출 : 홍염살, 시험 추출 : 초롱, 변형 추출 : AEDD, 누군가 놓쳐버린 사원증
      - 시간살인시간: 은빛·빛바랜 시계 케이스, 에칭·녹슨 시계침, 낙수의 잔, 경고장, 선불 시간 영수증
      - 시간살인시간 BokGak: 위 7개 + 엇낀 시간, 강제 얽힘 시퀀스 장치, 초정밀 시간 가속 장치, 긴급 부여형 수사관 배지
      - 20번구의 기적: 털방울 모자, 거대한 선물 보따리, 슬픈 봉제인형
      - 20번구의 기적 BokGak: 위 3개 + 불 꺼진 랜턴, 불 꺼진 촛대, 포장용 상자, 포장용 끈
      - 워프특급 살인사건: 결정화된 혈액, E식 차원 단검, 휴대용 역장 배터리, 생체 발전형 배터리, 심장 리액트 모듈, 의체관절 서보모터, 일반석 할인 바우처, 아이스크림 통조림
      - 워프특급 살인사건 BokGak: 위 8개 + 피로 된 살점, 살점으로 된 피, 경혈식 글레이브, 남겨진 차원 건틀릿, W사 보급 모자
    - PUZZLES.md의 "20구의 기적 계열"은 원판이 아니라 BokGak판 고유 기프트와 융합 결과(선물·기쁜 봉제인형·그림자 괴물)가 섞인 목록이다. "LCB 정기검진 계열"의 고위험 작전용 장비, "시계 계열"의 회중시계 넷도 고유 기프트가 아니라 융합 결과다. 라벨을 "…테마팩 고유 기프트"로 쓰려면 이 구분을 따른다.
  - 세트 3 헬스치킨 묶음 (T7 합친 뒤): `puzzles/03-pi.json` `groups[2].predicate.strict`를 `members`에서 `{ "themePack": "헬스치킨" }`으로 바꾸고 `--stamp`로 다시 찍었다. `members`와 스냅샷은 그대로라 퍼즐 해시와 진행 저장도 그대로다. 판에 있는 16장 중 이 조건에 맞는 것은 이 네 장뿐이다(날카로운 실과 바늘은 판에 없음).
  - 확인: `npm run typecheck`, `npm test`, `npm run build`, `npm run puzzles:check`(3세트 통과) 통과. `fetch-sources.ts`는 2026-12-09에 실제로 돌려 위 스냅샷을 받았다. `data:fetch` 전체는 다시 돌리지 않았다(위키·추출본 스냅샷이 다시 쓰이므로).

### T8. 새 세트 3개 — 완료 (선행: T7, T12)

- 범위: `puzzles/` 새 파일 3개, `docs/PUZZLES.md` 갱신
- 지식형 묶음(출처·효과) 위주. 후보는 `docs/PUZZLES.md` 아래쪽
- 효과·출처 라벨은 근거(설명문 문장, 위키 문서)를 PR에 적는다.
- 완료: `puzzles:check` 통과, 사람이 직접 한 판씩 풀어 보고 승인
- 결과 (2026-12-09~10, 사람이 개발 서버에서 세 세트를 풀어 보고 2026-12-10 승인):
  - 만든 것: `puzzles/04-buljosim.json`(불조심), `05-halin.json`(할인 행사), `06-kalkkeut.json`(칼끝). `no` 4·5·6, 세 파일 모두 `verifiedAt` 2026-12-09로 찍었다. 표와 함정은 `docs/PUZZLES.md` "검증된 세트" 4~6.
  - `docs/PUZZLES.md`: 융합 레시피 3개(캐스크 스피리츠·기쁜 봉제인형·과충전된 배터리)를 `fusionOf` 값으로 고치고, 쓴 후보에 [사용]을 붙였다. 테마팩 후보 4계열 절은 위 T12 소속표를 따르도록 했다.
  - 묶음 종류: 출처 6개(테마팩 3, 융합 3), 효과 3개, 키워드 + 이름 함정 2개(세트 4 화상, '불'이지만 화상 아님), 이름 패턴 1개(세트 6 '검', level 0). 효과 라벨은 판 위 16장의 `descKo`를 모두 훑어, 라벨 문구에 맞는 카드가 묶음 밖에 있으면 다른 묶음이 반드시 가져가게 하고 `loose`에 적었다 (D-027).
  - 쓰다가 바꾼 것
    - 세트 4: 밝게 빛나는 등불(키워드 무)은 설명에 "[Combustion] 얻음"이 있어 '화상은 아님' 라벨이 다툼거리가 된다. 선불 시간 영수증으로 바꿨다.
    - 세트 5: 자율 작동식 관절은 이름('관절')이 판의 의체관절 서보모터와 겹쳐, 힌트 두 장에 둘 수 있는 이름 깨끗한 융합 카드가 모자랐다. C형 정리 요원 장비 세트로 바꿨다.
    - 세트 6: 장관(`Sublimity (MD)`)은 PUZZLE_DESIGN.md "데이터 함정"에 적힌 기프트라 같은 계열 융합인 절경으로 바꿨다.
    - 테마팩 묶음이 있는 세트에는 그 테마팩의 BokGak판에만 있는 기프트(엇낀 시간 등)를 두지 않았다 (D-028).
  - 라벨 근거
    - 세트 4 '화상 기프트', '이름엔 '불', 화상은 아님': 검증기가 `keyword: burn` / `nameHas: 불` + `notKeyword: burn`으로 판정한다. 화상 7장 중 잔불·재점화 플러그는 LCB 묶음, 훔쳐온 불꽃은 융합 묶음이 가져간다. '불' 이름 6장 중 잔불·훔쳐온 불꽃은 화상이다. '불' 넷의 `descKo`에는 [Combustion]이 없다.
    - 세트 4 'LCB 정기검진 테마팩 고유 기프트': `themePacks`에 `LCB 정기검진`이 있다(통상 작전용 장비 9778·작전 승인 카드 9779·잔불 9776·재점화 플러그 9774). 판의 다른 12장에는 없다. 위키 https://limbuscompany.wiki.gg/wiki/LCB_Regular_Check-up_Theme_Pack 의 "Unique E.G.O Gifts" 절에 Regular Operational Gear, Operation Authorization Card, Embers, Re-ignition Plug가 있다(2026-12-09 확인). 고위험 작전용 장비는 그 절에 없다.
    - 세트 5 '워프특급 살인사건 테마팩 고유 기프트': `themePacks`에 `워프특급 살인사건`(의체관절 서보모터 9738·심장 리액트 모듈 9737·휴대용 역장 배터리 9735·일반석 할인 바우처 9732). 위키 https://limbuscompany.wiki.gg/wiki/Murder_on_the_WARP_Express_Theme_Pack "Unique E.G.O Gifts" 절에 Prosthetic Joint Servos, Cardiovascular Reactive Module, Portable Barrier Battery, Economy Class Discount Voucher가 있다(2026-12-09).
    - 세트 6 '육참골단 테마팩 고유 기프트': `themePacks`에 `육참골단`(해진 삿갓 9719·녹슨 칼자루 9713·조각난 칼날 9714·검은 장부 9712). 위키 https://limbuscompany.wiki.gg/wiki/Yield_My_Flesh_to_Claim_Their_Bones_Theme_Pack "Unique E.G.O Gifts" 절에 Ragged Bamboo Hat, Rusted Hilt, Fractured Blade, Black Ledger가 있다(2026-12-09).
    - '융합으로만 나옴' (세트 4·5·6): 12개 모두 `fusionOf`가 있고 `themePacks`가 없다. `data/raw/wiki-egogiftlist-2026-12-09.lua`에 결과마다 항목이 하나뿐이고 경로는 `'''Fuse E.G.O Gifts:'''` 하나다. 위키 문서는 https://limbuscompany.wiki.gg/wiki/Module:EgoGiftList/data (스냅샷 원본)와 https://limbuscompany.wiki.gg/wiki/List_of_E.G.O_Gifts/Fusion (융합 표, 12개 이름이 모두 원문에 있음, 2026-12-09)이다. 기프트별 문서는 위키에 없다. `/wiki/<영어 이름>`은 12개 모두 404였고, 위키 검색(`api.php` `list=search`)에서도 그런 문서가 나오지 않았다 (D-026).
      - 세트 4: 그림자 괴물 = Snuffed Lantern, Snuffed Candlestick (335행), 진원점 = Gemstone Oscillator, Wobbling Keg (169행), 고위험 작전용 장비 = Regular Operational Gear, Operation Authorization Card (354행), 훔쳐온 불꽃 = Burning Intellect, Decamillennial Hearthflame, Charred Disk (161행)
      - 세트 5: 하츠 파워드 쥬얼 = Cardiovascular Reactive Module, Crystallized Blood (317행), C형 정리 요원 장비 세트 = W Corp. Standard Issue Cap, E-Type Dimensional Dagger, Portable Barrier Battery (396행), 과충전된 배터리 = Biogenerative Battery, Crystallized Blood (315행), 영구동력 서보모터 = Cardiovascular Reactive Module, Prosthetic Joint Servos (316행)
      - 세트 6: 탁마 = Worn Hilt, Broken Blade (358행), 절차탁마 = Virtue - Zhi (智), Virtue - Yong (勇), Virtue - Ren (仁) (391행), 절경 = Worn Hilt, Fractured Blade (357행), 본국검보 = Overused Whetstone, Red Tassel, Unadorned Sword-guard (433행)
    - 세트 5 '상점 비용 30% 감소' (`descKo`): 리뉴얼 굿즈 "상점에서 E.G.O 기프트 강화 비용 30% 감소", 프레스티지 카드 "상점에서 E.G.O 기프트 구매 비용 30% 감소", 체험형 플랜 가이드 "상점에서 스킬 교체 비용 30% 감소 (스킬 관측 비용 제외)", 사전 예약 할인권 "상점에서 일반 새로 고침 비용 30% 감소". 판의 다른 12장 설명에는 '상점'·'비용'이 없다. 일반석 할인 바우처는 "턴 종료 시, 속도가 5 이하인 가장 느린 인격이 다음 턴에 [Agility] 1 얻음."
    - 세트 5 '코스트가 늘어나는 기프트' (`descKo`): 생존의 이정표 "층 보스 클리어 시, (80 + 해당 전투에 참여한 인격 수 x 5)만큼 코스트 추가로 획득", 황금색 항아리 "전투 승리 시 획득하는 코스트 20% 증가", 게걸스러운 망치 "전투 승리 시, (사망한 적의 수 x 3)만큼 코스트 획득.", 봉이 인형 "층 클리어 시 보유한 코스트가 1.5배씩 늘어남". 판의 다른 12장 설명에는 '코스트'가 없다. 봉이 인형 문장 때문에 '얻는' 대신 '늘어나는'으로 썼다.
    - 세트 6 'E.G.O 자원을 얻는 기프트' (`descKo`): 플라스크 속의 아이 "전투 승리시 가장 적게 보유한 E.G.O 자원 2종을 2개씩 얻음", 도착증 "해당 스킬 속성의 E.G.O 자원을 다음 턴 시작 시 얻음", 가치처분 "전투 중 아군 사망 시, 모든 E.G.O 자원을 2개씩 얻음", 먹어치우는 큐브 "아군 사망 시 해당 아군의 1,2 스킬 속성의 E.G.O 자원 1개씩 얻음". 판에서 그 밖에 'E.G.O 자원'이 나오는 카드는 검은 장부("무작위 E.G.O 자원을 획득")뿐이다. 육참골단 묶음이 반드시 가져가고, `loose`에 함정으로 적었다.
    - 세트 6 '이름에 '검'': `nameHas: 검`. 판에 6장(신검합일·깨어진 대검·창포검·누군가의 푸른 검·검은 장부·본국검보)이고 뒤의 둘은 육참골단·융합 묶음이 가져간다.
  - `puzzles:check` (검사 → `--stamp` → 다시 검사):

    ```
    01-gamjeon.json: 통과
    02-manggajin.json: 통과
    03-pi.json: 통과
      경고: 죄악 속성 sloth 기프트가 정확히 4개다: Jolly Plushie(기쁜 봉제인형), Arrested Hymn(억류된 찬송), Bloody Mist(피안개), Blood, Sweat, and Tears(고혈)
      경고: 죄악 속성 lust 기프트가 정확히 4개다: Tango Marinade (MD)(탱고 닭양념장), Contaminated Needle & Thread (MD)(오염된 실과 바늘), Bloody Gadget(블러디 가젯), Blood-red Mane (MD)(핏빛 갈기)
    04-buljosim.json: 통과
    05-halin.json: 통과
      경고: 죄악 속성 pride 기프트가 정확히 4개다: Trial Plan Guide(체험형 플랜 가이드), Hearts-powered Jewel(하츠 파워드 쥬얼), Overcharged Battery(과충전된 배터리), Portable Barrier Battery(휴대용 역장 배터리)
      경고: 죄악 속성 gluttony 기프트가 정확히 4개다: Pre-order Discount(사전 예약 할인권), Cardiovascular Reactive Module(심장 리액트 모듈), Economy Class Discount Voucher(일반석 할인 바우처), Milepost of Survival(생존의 이정표)
    06-kalkkeut.json: 통과
    퍼즐 6개 검사: 통과 6, 실패 0
    ```

    새 경고는 세트 5의 오만 4개와 탐식 4개다. 둘 다 네 장이 세 묶음에 흩어져 있고, 죄악 속성은 묶음 기준이 아니라서 그대로 둔다 (D-005).
  - 확인 (리뷰 반영 뒤 마지막, 2026-12-10): `npm run puzzles:check` 6세트 통과, `npm run typecheck`, `npm test`(16파일 376개, D-022 힌트 두 장 검사 포함), `npm run build`(JS 51.60 kB, gzip 13.88 kB) 통과. 화살표 UI는 Orca 내장 브라우저 360px에서 여섯 세트를 넘겨 보며 가로 넘침이 없음(`scrollWidth` = `clientWidth` = 360)을, 1024px에서 정상 배치를 확인했다.
  - 화면 확인 (Orca 내장 브라우저, 개발 서버): 세트 4·5·6 모두 카드 16장과 아이콘 16개가 뜨고 콘솔 오류는 없다.
  - 코드 리뷰 반영 (2026-12-09, 사람 지시)
    - 360px 넘침: 탭이 6개가 되자 360px 폭에서 가로로 넘쳤다(문서 `scrollWidth` 464 > `clientWidth` 360). 사람 지시로 세트 탭 목록을 "‹ 지금 세트 제목 ›" 한 줄로 바꿨다 (D-029). 고친 파일은 `src/ui/views.ts`(`tabsHTML`), `src/ui/app.ts`(화살표 클릭, Enter 제외 대상), `src/styles.css`, `src/ui/app.test.ts`(탭 목록 대신 제목·화살표로 검사, 양 끝 순환·세트 하나일 때 화살표 끔 테스트 추가)다. T6 범위 파일이지만 사람이 이 브랜치에서 하라고 했다.
    - 세트 5: III티어가 상점 묶음 넷뿐이라 티어만으로 그 묶음이 갈렸다. 워프 묶음의 생체 발전형 배터리(II)를 휴대용 역장 배터리(III, 같은 테마팩)로 바꿨다. 힌트 두 장은 그대로이고, 과충전된 배터리와의 '배터리' 이름 짝도 남는다. 다시 찍었다. 휴대용 역장 배터리는 C형 정리 요원 장비 세트의 재료이기도 하다.
    - 해설 수정: 세트 4 화상 묶음에 재점화 플러그 추가, 세트 6 절경 재료를 '낡은 칼자루(BokGak)와 조각난 칼날'로, PUZZLES.md 탐식 경고 '세 묶음'.
    - D-026을 확정으로 바꿨다.
    - 리뷰 2번 (사람이 A안 선택, 2026-12-10): 세트 5 융합 묶음의 처음 두 장(하츠 파워드 쥬얼·C형 정리 요원 장비 세트)은 판 위 워프 기프트를 재료로 만든 융합이라, 워프 묶음(당시 더 높은 `level`)을 가리켰다. `loose`에 없어 D-022 검사가 못 잡았다. 워프 묶음을 `level` 1·`groups[1]`, 융합 묶음을 `level` 2·`groups[2]`로 맞바꿔, 융합 힌트가 나올 때는 워프 묶음이 이미 풀려 있게 했다. 카드는 그대로다. 융합 해설을 `loose`와 맞게 고치고, 2026-12-10에 다시 찍었다. 세트 6 탁마는 육참골단 묶음이 더 낮은 `level`이라 그대로 둔다. 기준은 `docs/PUZZLE_DESIGN.md` 함정 절에 적었다.
    - 같은 기준으로 세트 4·6의 다른 힌트 두 장도 봤다. 더 높은 `level`의 안 푼 묶음처럼 보이는 카드는 없다. 세트 4 LCB 묶음의 통상 작전용 장비·작전 승인 카드는 융합 묶음 고위험 작전용 장비의 재료지만, 융합 결과처럼 보이지는 않는다.
  - 사람이 볼 것: 세 세트 모두 테마팩 묶음과 융합 묶음이 하나씩 들어가 형식이 비슷하다. 플레이 뒤 한 세트를 다른 종류로 바꾸라고 하면 바꾼다. 난이도(`level`)는 작성자 추정이다.

## 4단계 (사람이 고른 뒤 시작)

- T9. 배포 — GitHub Pages (D-032). D-031 조건을 배포 전에 채운다: 화면에 비공식 팬 프로젝트·Project Moon 권리 표기 추가, README에 권리자 요청 시 내리는 연락 방법 추가, 광고·결제·후원 링크 없음 확인 — 완료 (아래 절)
- T10. 힌트 (같은 묶음 카드 두 장 공개, D-014) — 완료 (아래 절)
- T11. 데일리 모드 — 날짜로 세트 고정, 세트가 충분히 쌓인 뒤
- T13. 판 만드는 방법론 정리 — 배포(T9) 뒤, 세트를 늘리는 작업의 하나로 한다 (2026-12-10 사람 지시) — 완료 (아래 절)
  - T8에서 손으로 한 과정을 문서와 도구로 남긴다. 다룰 것:
    - 묶음 후보 고르기(출처·효과 우선)
    - 판 전체의 티어·키워드·죄악 개수 맞추기. 예: 세트 5는 III티어가 한 묶음에만 몰려 티어로 그 묶음이 갈렸다.
    - 효과 라벨을 판 위 16장 설명과 대조하기 (D-027)
    - 힌트 두 장과 `level` 순서 (`docs/PUZZLE_DESIGN.md` 함정 절)
    - BokGak 전용 기프트 피하기 (D-028)
    - 근거 모으기(설명문 인용, 테마팩·융합 위키 문서, D-026)
  - T8에서 쓴 일회용 스크립트(이름→wikiKey 변환, 판 위 설명문 훑기, 개수 세기)를 `scripts/`의 작성 도우미로 만들지 이때 정한다.
- T14. 새 세트 7·8·9 (효과 피벗 시험) — 완료 (2026-12-11 사람 지시, 아래 절)
- T15. 검증기 경고 추가 (T13 제안) — 완료 (2026-12-12 사람 지시, 아래 절)

### T9. 배포 — 완료 (2026-12-10)

- 배포 확인 (2026-12-10): 저장소 공개·Issues 켜짐·Pages 켜짐(API로 확인). `main` `6f695c9` push 뒤 Actions 실행 48386973894가 성공했다. `https://nlico.github.io/LimbusEGOGiftConnections/`의 페이지·JS·CSS가 200이고, 배포된 JS에 여섯 세트 제목과 Project Moon 표기가 들어 있으며, 아이콘 URL이 200으로 불러와진다. 커스텀 도메인은 쓰지 않는다 (쓰게 되면 `base`를 `/`로 바꾸고, localStorage 출처가 바뀌어 진행 기록이 넘어가지 않는다).

- 범위: `vite.config.ts`(`base`), `.github/workflows/deploy.yml`, `src/ui/views.ts`(하단 문구), `src/styles.css`(하단 문단 간격), `src/ui/app.test.ts`(하단 문구 테스트), `README.md`, `docs/DECISIONS.md`(D-033·D-034)
- 결과:
  - `base`: 빌드·미리보기는 `/LimbusEGOGiftConnections/`, 개발 서버·Vitest는 `/` (D-033).
  - 워크플로: `main` push·손 실행 → `npm ci` → typecheck → test → puzzles:check → configure-pages → build → upload-pages-artifact, 통과하면 deploy-pages. Node 22 (D-034).
  - 하단 문구: 기존 출처 문단 아래에 "비공식 팬 프로젝트다. 림버스 컴퍼니와 모든 게임 자산의 권리는 Project Moon에 있다."를 둔다 (D-031 조건 2).
  - README: 플레이 주소 `https://nlico.github.io/LimbusEGOGiftConnections/`, 배포 절, 권리자가 요청하면 내린다는 문장과 연락처(저장소 Issues) (D-031 조건 4).
  - 광고·결제·후원 링크 없음 (D-031 조건 1): `src/`(`src/data/` 포함), `index.html`, `vite.config.ts`, `scripts/`, `puzzles/`와 빌드 결과 `dist/`에서 ko-fi·patreon·paypal·toss.·donat·sponsor·adsense·googlesyndication·analytics·buymeacoffee·후원·광고·결제를 대소문자 무시로 찾았고 하나도 없다. `package-lock.json`의 `sponsors` 주소는 의존성 메타데이터라 배포본에 들어가지 않는다. 빌드 결과가 부르는 외부 주소는 `limbuscompany.wiki.gg`(아이콘·출처 링크)와 `fonts.googleapis.com`(글꼴)뿐이다.
  - localStorage 키는 `limbus-gift-connections-v2`로 프로젝트 이름이 붙어 있어 D-032의 `github.io` 출처 공유 조건을 이미 채운다.
  - 확인: 깨끗한 워크트리(`node_modules`·`data/cache` 없음)에서 `npm ci` → `npm run typecheck` → `npm test`(16파일 402개) → `npm run puzzles:check`(6세트 통과) → `npm run build`(JS 52.72 kB, gzip 14.33 kB) 통과. `dist/index.html`의 JS·CSS가 `/LimbusEGOGiftConnections/assets/`를 가리키고, `vite preview`에서 하위 경로의 페이지·JS·CSS가 200, 루트 `/assets/…`는 404다. 개발 서버는 루트에서 `/src/main.ts`를 낸다. Orca 내장 브라우저 360px로 미리보기를 열어 여섯 세트 모두 카드 16장·아이콘 16개가 불러와지고, `scrollWidth` = `clientWidth`(세로 스크롤바 제외 345), 요소 오른쪽 끝 최대값 345, 새 하단 문구까지 넘침 없음, 콘솔 오류 없음, 네트워크 응답 80개 모두 200을 확인했다.
  - 워크플로 문법: actionlint가 이 컴퓨터에 없어 돌리지 못했다. pyyaml로 읽어 트리거(`main` push, `workflow_dispatch`), 권한(`contents: read`, `pages: write`, `id-token: write`), build 단계 순서, `deploy.needs == build`, `github-pages` 환경을 확인했다. 액션 메이저 버전과 입력 이름은 각 저장소의 태그와 `action.yml`에서 확인했다. Node 22·npm 10 조합과 Linux(대소문자 구분) 체크아웃은 로컬에서 돌리지 않았다. 코드가 직접 읽는 경로(`puzzles/`, `src/data/gifts.json`, `data/raw/`)는 `git ls-files`와 대소문자가 같고, `tsconfig.json`은 `forceConsistentCasingInFileNames` 기본값(켜짐)이다. 첫 CI 실행이 이 둘의 첫 확인이다.
- 사람이 할 것 (이 순서로):
  1. 저장소를 공개로 바꾼다 (D-032: 무료 요금제 Pages 조건. `data/raw/` 추출본과 `src/data/gifts.json`도 공개된다).
  2. Settings → Pages → Build and deployment → Source를 "GitHub Actions"로 둔다.
  3. Settings → General → Features에서 Issues가 켜져 있는지 본다 (README의 권리자 연락처).
  4. `main`을 push한다. 2번 전에 push해서 실패했으면 Actions 탭에서 "Deploy to GitHub Pages"를 다시 돌린다.
  5. 배포 뒤 `https://nlico.github.io/LimbusEGOGiftConnections/`에서 세트·아이콘이 뜨는지 본다. 그때 이 작업을 완료로 바꾼다.

### T10. 힌트 — 완료 (2026-12-09)

- 범위: `src/types.ts`(`SetProgress.hint`, 시작 때 사람 확인), `src/game/progress.ts`·`storage.ts`, `src/ui/app.ts`·`views.ts`, `src/styles.css`, 테스트, `docs/DATA.md` 5절, `docs/PRD.md`("MVP 다음" 힌트 줄, 사람 지시)
- 결과:
  - 저장: `SetProgress.hint?: number`(공개한 묶음 인덱스). 없는 옛 저장본은 그대로 살리고, 0~3 정수가 아니면 그 세트만 초기화한다 (D-030).
  - 로직: `progress.ts`의 `hintGroup`(남은 묶음 중 최저 `level`, 같으면 배열 순서. D-017), `hintAvailable`(끝나지 않았고 남은 묶음이 둘 이상), `revealHint`(세트당 1회, `hintAvailable`이 아니면 무시), `hintIds`(공개한 묶음 처음 두 장 중 보드에 남은 것), `shareText`(제목 줄 끝 ` 💡`).
  - 화면: 버튼 순서 `힌트 · 섞기 · 선택 해제 · 제출`. 공개한 두 장은 흰 점선 테두리와 모서리 💡(`::after`라 카드 글자는 그대로)로 표시하고, 선택 강조와 함께 보인다. 문구는 "표시한 두 장은 같은 묶음이다.", "힌트를 이미 썼다.". 끝난 세트와 남은 묶음이 하나인 세트에서는 버튼이 꺼진다. 힌트를 쓴 판은 실수 0번이어도 "클리어"(D-030).
  - 600px 이하에서 아래 버튼 좌우 여백을 18px → 14px로 줄여 네 버튼이 한 줄에 든다.
  - 테스트: `progress.test.ts`(최저 level 선택, 맞힘·실수 불변, 두 번째 막힘, 풀린 묶음 건너뛰기, 같은 level 배열 순서, 끝난 세트 무시, 남은 묶음 하나면 무시, 공유 💡), `storage.test.ts`(복원, 필드 없는 옛 저장본 유지, 잘못된 값 초기화), `app.test.ts`(두 장 표시, 두 번째 막힘, 섞기·선택 뒤 유지, 새로고침 복원, 다음 level, 맞힌 뒤 표시 사라짐, 세트별 따로, 끝난 세트·남은 묶음 하나일 때 비활성, 클리어·💡, 이 세트 다시, 옛 저장본).
  - 확인: `npm run typecheck`, `npm test`(16파일 396개), `npm run build`(JS 30.30 kB, gzip 9.50 kB), `npm run puzzles:check`(3세트 통과) 통과. 개발 서버를 Orca 내장 브라우저 360·400·760px에서 띄워 힌트 전후 모두 문서 `scrollWidth` = `clientWidth`, 요소 오른쪽 끝 최대값 = `clientWidth`(345·385·745), 네 버튼이 한 줄(360px에서 제출 오른쪽 끝 312px)인 것을 확인했다. 힌트를 쓰고 진 끝 화면도 같은 세 폭에서 넘침이 없었다.
  - 코드 리뷰(2026-12-10) 반영: 남은 묶음이 하나면 힌트 버튼을 끈다, 끝 화면용 변수 이름을 `usedHint`로 바꿨다, 범위에 `docs/PRD.md`를 적었다. 힌트 카드를 선택하면 붉은 선택 테두리가 흰 점선에 덮이는 것은 그대로 둔다. 안쪽 점선으로 옮기는 안(A안)을 화면에 띄워 봤으나 사람이 지금 표시가 낫다고 정했다 (2026-12-10). 실수로 누르는 것을 막는 확인 단계는 두지 않았다.
  - main(T8, f5f325e) 합침 (2026-12-10): `src/styles.css` 600px 이하 줄은 T8의 `.tabs{width:100%}`와 T10의 `.bar .btn{padding:8px 14px}`를 둘 다 살렸다. DECISIONS는 D-026~D-029 다음에 D-030, TASKS는 4단계 목록에 T13 다음 T10 절. `app.test.ts`의 세트 이동은 T8 도우미 `step(1)`로 바꿨다. 합친 뒤 `npm run typecheck`, `npm test`(16파일 401개), `npm run build`(JS 52.58 kB, gzip 14.24 kB), `npm run puzzles:check`(6세트 통과) 통과. 360·400·760px에서 처음·힌트 뒤·힌트 쓰고 진 끝 화면·6번 세트 모두 `scrollWidth` = `clientWidth`, 요소 오른쪽 끝 최대값 = `clientWidth`, 아래 네 버튼 한 줄.

### T13. 판 만드는 방법론 정리 — 완료 (2026-12-10)

- 범위: `docs/PUZZLE_DESIGN.md`("세트 만드는 순서" 절, 머리 안내 한 줄), `scripts/puzzles-draft.ts`·`scripts/puzzles-draft-effects.ts`와 각 테스트(새 파일), `package.json`(`puzzles:draft` 항목 추가), `AGENTS.md`(명령표 한 줄), `docs/DECISIONS.md`(D-035·D-036, D-037 초안), `docs/PRD.md`(이름 패턴 줄, 2026-12-11 사람 지시), `docs/TASKS.md`. `puzzles/`·`src/`·`src/data/`·`prototype/`은 고치지 않았다.
- 결과
  - 순서: `docs/PUZZLE_DESIGN.md` "세트 만드는 순서"에 0~8단계와 단계별 점검 목록을 적었다. 단계는 판 종류 정하기, 묶음 후보 고르기, 판 파일 쓰기, 개수 맞추기, 효과 라벨 대조, 힌트 두 장과 `level`, BokGak·기존 세트 겹침, 퍼즐 파일 만들고 검증, 근거 모으기다. 목표 시간 합은 30분이다. T13 줄의 여섯 가지와 세트끼리 겹침 기준을 모두 다룬다. 도구가 보지 않는 것(효과 라벨의 참·거짓, 이름 뜻 함정, '확인' 줄, `level`, 위키 밖 획득 경로)은 따로 적었다.
  - 도구 (D-035): `npm run puzzles:draft -- sets | pack [테마팩] | fusion | find <글자> | board <판 파일|퍼즐 JSON> [--grep <글자>]... [--draft | --out <새 경로>]`. T8의 일회용 스크립트 셋(이름→wikiKey, 설명문 훑기, 개수 세기)을 `board`가 대신한다. `board`는 여기에 공통 속성·이름 겹침(함정·`loose` 후보), BokGak 검사(D-028), 힌트 두 장 검사(D-022 판정 조건, 융합 재료·결과, 출처, 이름 겹침을 `level` 순서와 함께), 기존 세트 겹침, 검증기 규칙 1~6을 더한다. 초안은 라벨 단어로 `strict`를 짐작한다 ('테마팩'→`themePack`, '융합'→`fusionOnly`, 키워드 이름→`keyword`, 따옴표 글자→`nameHas`, '○○은 아님'→`notKeyword`, 나머지→`members`). 읽기 전용이고 `--out`은 `puzzles/`·`src/data/`·이미 있는 파일을 거절한다.
  - 세트끼리 겹침 (D-036, 2026-12-11 사람 지시로 확정): 같은 종류는 연속 세 세트까지 쓴다. 출처·테마팩만은 테마팩이 다르면 이어 써도 된다. 같은 라벨·같은 대상은 다시 쓰지 않는다. 묶음 종류 조합이 기존 세트와 같으면 바꾼다. 한 묶음의 카드를 두 장 이상 다시 쓰지 않는다. 판 보고서 7절이 '주의(D-036)'로 알린다. 2026-12-10 `sets` 결과는 아래와 같다. 그래서 세트 7에는 융합 묶음을 두지 않는다. 테마팩 묶음은 앞 세트에 없던 테마팩이면 쓸 수 있다.
    - 출처·테마팩: 세트 3·4·5·6
    - 출처·융합: 4·5·6
    - 키워드+이름 함정: 3·4
    - 키워드: 1·2·3·4
    - 이름 패턴: 1·2·3·6
    - 사람 판단(효과·뜻): 1·2·5·6
  - 상태 효과·편성 번호 색인 (2026-12-11, 사람 지시): `scripts/puzzles-draft-effects.ts`(새 파일). `tags [ID]`, `slots [번호]`, 판 보고서 9절. 강화판은 위키 스냅샷 `+` 항목으로 본다 (D-035 추가). 2026-12-11 데이터 기준 결과는 다음과 같다.
    - 기본판 편성 전용 효과는 1번 28장, 2번 21장, 3번 10장, 4번 7장, 5번 4장, 6번 12장, 7번 2장, 8번 1장이다. 전용 표기 없이 '편성'을 따지는 설명은 19장이다.
    - 강화하면 편성 번호가 바뀌는 기프트는 22장이다. 편성 4번 전용 7장 중 찰랑이는 연료통을 뺀 6장이 강화하면 5번(·6번)으로 넓어진다 (수술용 메스·목공용 대못·연육 망치는 +2, 선고의 순간·벼려진 가지·굳게 쥔 상은 +1부터). 강화하면 4번이 붙는 기프트는 재단용 가위·동티·워킹 베이스·소흥주다.
    - 처음 '편성 순서'로만 찾아 10장이라고 했던 것은 검색 실수였다. 한국어 설명은 대부분 '[편성 4번 인격 전용 효과]'처럼 '순서' 없이 쓴다.
  - 테스트: `scripts/puzzles-draft.test.ts` 38개, `scripts/puzzles-draft-effects.test.ts` 12개. 가짜 기프트로 판 파일 읽기, 이름 찾기(따옴표 정규화·후보·모호함), 조건 짐작, 종류 분류, 정확히 4장 셋 가르기, `--grep`, BokGak, 힌트 검사(융합 방향·`level` 바꾸면 괜찮음·D-022·이름 겹침), 겹침(종류·라벨·대상·구성·연속 세 세트·`no`로 앞 세트만), 초안이 검증기 규칙 7만 걸리는지, `--out` 거절, CLI 종료 코드를 본다.
- 검증: 세트 5를 정리한 순서로 처음부터 따라갔다. 퍼즐 파일은 만들지 않았다. 판 파일·초안은 세션 임시 폴더에 두었다.
  - 리뷰 전 판은 커밋에 없다(첫 커밋 23cdc43에 이미 고친 판이 들어 있다). T8 기록대로 다시 꾸몄다: 워프 묶음에 생체 발전형 배터리, 융합 묶음 `level` 1, 워프 묶음 `level` 2.
  - 0단계 `sets`: 세트 5에 `no: 5`를 주면 세트 1~4하고만 비교한다. 출처·테마팩이 3·4로 2세트 연속이라 D-036에 걸리지 않는다.
  - 1단계 후보 고르기
    - `pack 워프특급 살인사건`: 고유 기프트 12개가 원판·BokGak와 BokGak만(남겨진 차원 건틀릿·W사 보급 모자·피로 된 살점, 살점으로 된 피·경혈식 글레이브)으로 나뉘어 나온다. 이 기프트를 재료로 쓰는 융합 결과 5개(자율 작동식 관절·과충전된 배터리·영구동력 서보모터·하츠 파워드 쥬얼·C형 정리 요원 장비 세트)도 레시피와 함께 한 번에 나온다.
    - `find "비용 30%"`: 데이터 전체에서 정확히 네 장이 나오고, 상점 묶음 넷이다.
    - `find 코스트`: 다섯 장이 나온다. 다섯째인 부(EX)는 판에 없다.
  - 3단계 개수 (리뷰 전 판)
    - 2절이 '주의: 티어 III 4장 = 묶음 0(상점 비용 30% 감소) … 티어만으로 이 묶음이 갈린다'를 낸다. 리뷰 지적 1이다.
    - 3절 묶음 0의 '티어 III: 판 위 다른 카드 없음'도 같은 뜻이다.
    - 고친 판에서는 같은 줄이 '티어 III: 다른 카드 휴대용 역장 배터리[묶음 1]'로 바뀌고, 2절 주의가 없어진다.
  - 5단계 힌트 (리뷰 전 판)
    - 6절에 '주의'가 3개 나온다. 하츠 파워드 쥬얼은 심장 리액트 모듈을 재료로 만든 융합이라는 줄과, 워프 계열로 만든 융합이라는 줄 두 개다. C형 정리 요원 장비 세트는 워프 계열로 만든 융합이라는 줄 하나다. 셋 다 "더 높은 `level` 묶음 2(워프)"를 가리킨다. 리뷰 지적 2다.
    - 두 묶음의 순서를 바꾸면 '괜찮음'으로 바뀐다.
    - T8에서 뺀 자율 작동식 관절을 융합 묶음에 넣어 보면 '관절' 이름 겹침이 '확인'으로 나온다.
  - 고친 판(현재 세트 5와 같은 카드·순서) 결과
    - 2절에 실패·주의가 없다. 죄악 오만·탐식 경고만 있다 (T8과 같다).
    - 3절 이름 겹침은 3쌍이다: '할인' 사전 예약 할인권·일반석 할인 바우처, '서보모터' 의체관절 서보모터·영구동력 서보모터, '배터리' 휴대용 역장 배터리·과충전된 배터리. 실제 파일의 `loose` 함정과 같다.
    - 4절 `--grep 상점`·`--grep 코스트`는 각각 그 묶음 넷만 걸린다. `--grep 할인`은 0장이다. 일반석 할인 바우처의 함정은 설명이 아니라 이름이라 3절에서 나온다.
    - 8절은 통과다.
  - 7단계 초안: `--out`으로 쓴 초안은 `id`·`no`·`title`·라벨·`level`·`members` 순서·`strict` 넷이 `puzzles/05-halin.json`과 같다.
    - 다른 것은 손으로 쓰는 부분뿐이다: 상점 묶음 `loose`(+일반석 할인 바우처), 워프 묶음 `loose`(+과충전된 배터리·영구동력 서보모터), `note` 넷.
    - 초안 사본에 `npm run puzzles:check -- --stamp <임시 경로>`를 돌리니 규칙 1~6을 통과하고 스냅샷이 찍혔다.
  - 8단계 근거: `grep -n "Hearts-powered Jewel" data/raw/wiki-egogiftlist-2026-12-09.lua`가 317행을 낸다. T8 기록과 같다.
  - 각 단계 명령은 1초 안에 끝난다. 사람이 처음부터 30분 안에 끝내는지는 재지 않았다. 다음 새 세트(세트 7)를 만들 때 단계별 시간을 재 본다. → 재지 않기로 했다 (2026-12-12 사람 지시. 제작 시간은 따로 관리하지 않는다).
  - 도구로 걸리지 않고 사람이 본 것
    - 효과 라벨의 '늘어나는'(봉이 인형)처럼 낱말 선택은 설명문을 읽어야 한다.
    - 판정 조건 짐작은 라벨 낱말에 기댄다. 라벨에 '테마팩'·'융합'·키워드 이름·따옴표가 없으면 `members`로 떨어진다.
    - '사람 판단' 종류에 효과와 이름 뜻(뼈다귀 등)이 섞여 있다. 7절은 그 라벨들을 보여 주고 가르는 것은 사람이다.
  - 여섯 세트 전체에 `board`를 돌렸다. 모두 8절 통과, 2절 실패·주의 없음, 6절 '주의' 0개다. '확인'은 세트 1 2개('조각'), 2 2개('기억'), 4 2개('작전'), 5 1개다. 세트 1·2·4는 T7·T8에서 사람이 본 조합이다.
- 사람이 볼 것
  - 세트 5 '확인' 1개: 워프 묶음(`level` 1)의 처음 두 장 중 의체관절 서보모터가 융합 묶음(`level` 2)의 영구동력 서보모터와 '서보모터'가 겹친다. T8 리뷰에서 두 묶음의 `level`을 바꾼 뒤 생긴 조합이다. 리뷰 기록은 세트 4·6만 다시 봤다고 적었다. 힌트 두 장은 '의체관절 서보모터 + 심장 리액트 모듈'이라 워프 묶음으로 읽힐 가능성이 크다고 본다. 세트 파일은 고치지 않았다 (범위 밖).
  - D-036: 2026-12-11 사람이 "다른 테마팩이면 이어 써도 되고, 융합만 쉰다"로 정했다. 반영했다.
- 제안 (검증기 규칙은 바꾸지 않았다)
  - `puzzles:check`에 경고 두 개를 더하는 안이다. 하나는 티어·키워드가 정확히 4장이고 그게 의도한 묶음과 같은데 라벨 조건이 그 값이 아닌 경우(값만으로 묶음이 갈림)다. 다른 하나는 처음 두 장이 `level`이 더 높은 묶음 카드를 재료로 만든 융합인 경우다. 지금은 `puzzles:draft`만 알린다. 실패가 아니라 경고로 두는 것이 맞다고 본다. 둘 다 사람이 보고 그대로 둘 수 있는 경우가 있다. 여섯 세트에는 둘 다 지금 하나도 없다.
- 확인 (2026-12-11, 색인 추가 뒤): `npm run typecheck` 통과, `npm test`(18파일 452개. T9 뒤 402개에서 도구 테스트 50개가 늘었다) 통과, `npm run build`(JS 52.72 kB, gzip 14.33 kB. UI는 바뀌지 않았다) 통과, `npm run puzzles:check`(6세트 통과, 죄악 경고는 세트 3·5의 기존 넷) 통과. `git diff`에 `puzzles/`·`src/`는 없다.

### T14. 새 세트 7·8·9 — 완료 (2026-12-11)

- 범위: `puzzles/07-pyeonseongpyo.json`(편성표)·`08-jeongsin.json`(정신 차려)·`09-jungji.json`(중지), `docs/PUZZLES.md`(검증된 세트 7~9, 쉬운 묶음 풀, 후보 [사용] 표시), `scripts/puzzles-draft.ts`·`scripts/puzzles-draft-effects.ts`와 테스트, `docs/DECISIONS.md`(D-035 넓힘, D-036 참고로 낮춤, D-037~D-039), `docs/PUZZLE_DESIGN.md`, `docs/TASKS.md`. 브랜치 `t14-sets-7-8`.
- 결과
  - 인게임 효과(편성 번호·회복·코인 위력·소속)를 피벗으로 쓴 세트 셋을 만들었다. 표와 함정은 `docs/PUZZLES.md` "검증된 세트" 7~9.
    - 세트 7 편성표: 진동(0) / 절차탁춘 테마팩(1) / 체력을 회복하는 기프트(2) / 편성 4번에 효과가 있는 기프트(3). 12장 단계 함정 덕목 - 인, 마지막 8장 교차 함정 찰랑이는 연료통.
    - 세트 8 정신 차려: 시간살인시간 테마팩(0) / 편성 1번에 효과가 있는 기프트(1) / 정신력을 회복하는 기프트(2) / 침잠(3). 12장 단계 함정 아직 따뜻한 커피, 마지막 8장 교차 함정 넝마·머나먼 별.
    - 세트 9 중지: 중지 소속을 챙기는 기프트(0) / 코인 위력을 올리는 기프트(1) / 체력을 회복하는 기프트(2) / 출혈(3). 첫 줄 단계 함정 중지의 규율·앙갚음 장부 : 번외, 12장 단계 함정 작품이 된 마에스트로 링, 마지막 8장 교차 함정 혈향도래. 소속 → 효과 → 효과 → 키워드 순이라 첫 두 줄이 쉬운 지식(키워드·테마팩)인 틀을 깼다.
  - 사람이 풀어 보며 정한 기준 (2026-12-11)
    - D-037: `level`은 판에서 그 묶음을 실제로 골라내는 난이도(예상 풀이 순서)다. 지식 순서(키워드 10개 < 테마팩·편성 1·2번·소속 < 부가 상태 효과·편성 3~6번·이벤트 테마팩 < 융합), 풀이 흐름(쉬운 줄 → 12장에서 딱 4장 → 마지막 8장 교차 함정), 함정 기준(집이 먼저 풀림, 첫 줄 뒤 함정 1~3장), 첫 두 줄 종류를 정해 두지 않음. 이름 패턴의 `level` 0 고정은 뺐다.
    - D-038: 한 세트 안에서 같은 기준의 묶음은 하나만(같은 축의 값만 다른 묶음·맞짝 금지).
    - D-039: 테마팩 전용 융합(재료가 모두 한 테마팩)은 그 테마팩 묶음이 있는 판에 두지 않는다.
    - D-036: 세트끼리 겹침은 참고만 한다 (세트 순서는 섞일 수 있다).
    - 아이콘이 닮아 생기는 헷갈림은 감수한다. 그림으로 묶는 세트는 필요하면 사람이 직접 만든다.
    - 제목은 판을 다 짠 뒤 붙이고 제목 때문에 카드를 바꾸지 않는다. 데일리 모드에서는 제목이 필요 없을 수도 있다.
  - 도구 (D-035): 판 보고서에 3절 함정 방향·같은 기준 묶음, 5절 테마팩 전용 융합, 9절 소속, 10절 풀이 흐름을 더했다. `factions` 명령과 `sets`의 첫 두 줄 요약을 더했다. 7절(세트끼리 겹침)은 '참고'만 낸다. 함정·후보 판정은 묶음 조건과 출처(테마팩 재료 융합 포함)·라벨 글자로 하고, 묶음 넷이 우연히 같은 티어·키워드인 것은 2절이 따로 본다. 마지막 8장의 두 묶음 사이 함정은 방향을 따지지 않는다.
- 라벨 근거
  - 키워드 묶음(세트 7 진동, 세트 8 침잠, 세트 9 출혈): 검증기가 `keyword`로 판정한다. 같은 키워드인 다른 카드는 세트 8 넝마·머나먼 별(정신력 회복 묶음), 세트 9 작품이 된 마에스트로 링(코인 위력 묶음)·혈향도래(체력 회복 묶음)이고 `loose`·풀이 흐름에서 함정으로 잡힌다.
  - 세트 7 '절차탁춘 테마팩 고유 기프트': `themePacks`에 `절차탁춘`. 위키 스냅샷 `data/raw/wiki-themepacks-2026-12-09.json`의 "Spring Cultivation Theme Pack" `unique`에 Red Cloth that Closes the Heart, Virtue - Zhi (智), Bloodflame Sword, Virtue - Ren (仁)가 있다 (https://limbuscompany.wiki.gg/wiki/Spring_Cultivation_Theme_Pack, 스냅샷 2026-12-09. 문서를 다시 열어 보지는 않았다). 같은 목록의 흑철마갑·덕목 - 용·소흥주는 판에 없다.
  - 세트 8 '시간살인시간 테마팩 고유 기프트': 같은 스냅샷의 "Timekilling Time Theme Pack" `unique`에 Silver Watch Case, Rusted Clock Hands, Chalice of Trickle-down, Warning Notice가 있다 (https://limbuscompany.wiki.gg/wiki/Timekilling_Time_Theme_Pack, 스냅샷 2026-12-09). BokGak판 전용 기프트와 전용 융합(회중시계 네 종)은 판에 없다.
  - '체력을 회복하는 기프트' (`descKo`)
    - 세트 7: 잿빛 코트 "입힌 피해량의 20%만큼 해당 아군이 체력을 회복", 편견 "가장 체력이 적은 아군이 최대 체력의 15%만큼 체력을 회복", 덧붙인 반창고 "자신의 최대 체력의 5%만큼 체력을 회복", 찰랑이는 연료통 "해당 피해를 받지 않고, 체력을 30 회복함". 판의 다른 12장 중 체력을 회복하는 카드는 덕목 - 인("체력 15 회복")뿐이고 절차탁춘 묶음이 가져간다. 혈염도의 '회복'은 정신력 회복과 최대 체력 상한이라 해당하지 않는다.
    - 세트 9: 귀로 "모든 아군이 최대 체력의 12%만큼 체력을 회복", 휴대용 구급상자 "아군 한 명의 체력을 최대 체력의 25%만큼 회복", 압박 붕대 "우울 속성 공격 스킬일 경우, 효과가 강화되어 추가로 3만큼 체력을 회복", 혈향도래 "최대 체력 3%만큼 체력 회복". 판의 다른 12장 중에는 앙갚음 장부 : 번외("입힌 스킬 피해량의 10%만큼 체력 회복")뿐이고 중지 묶음이 가져간다.
  - 세트 8 '정신력을 회복하는 기프트': 가시나무 관 "정신력이 가장 낮은 아군 1명의 정신력 8 회복", 치프 버틀러의 비급서 "속도 차이만큼 정신력을 회복", 넝마 "정신력 5를 추가로 회복", 머나먼 별 "자신의 정신력 3 회복". 판의 다른 12장 중에는 아직 따뜻한 커피("정신력 5 회복")뿐이고 편성 1번 묶음이 가져간다. 미적 감각·파란 별조각의 '정신력'은 적의 정신력이다.
  - 편성 번호 묶음 (`descKo`의 전용 효과 표기)
    - 세트 7 '편성 4번에 효과가 있는 기프트': 수술용 메스·목공용 대못·연육 망치 "[편성 4번 인격 전용 효과]", 선고의 순간 "[편성 3번, 4번 인격 전용 효과]". 위키 강화판에서 메스·대못·망치는 +2에 4·5번, 선고의 순간은 +1부터 3·4·5번, +2에 3·4·5·6번으로 넓어지지만 4번은 그대로라 라벨이 강화판에서도 참이다. 판의 다른 12장 중 찰랑이는 연료통("[편성 순서 2, 4번 인격 전용 효과]")은 체력 회복 묶음이 가져간다.
    - 세트 8 '편성 1번에 효과가 있는 기프트': 보급형 K사 앰플 "[편성 순서 1번 인격 전용 효과]", 잿빛 별자리의 가호·아직 따뜻한 커피 "[편성 1번 인격 전용 효과]", 백자연적 "[편성 1번 전용 효과]". 판의 다른 12장에는 편성 1번 효과가 없다. 넷 다 강화로 편성 번호가 바뀌지 않는다.
  - 세트 9 '중지 소속을 챙기는 기프트': 앙갚음 장부 "중지 소속 인격이 턴 시작 시 [HitResultUp] 1 … 얻음", 도둑맞은 해결사 잡지 "중지 소속 인격이 4인 이상 있다면, … 무작위 적 1명에게 [RetaliationBook] 부여", 중지의 규율 "중지 소속 인격은 효과가 강화되어 코인 위력 +2", 앙갚음 장부 : 번외 "전장에 있는 중지 소속 아군 1명당 모든 아군이 보호막 50씩 얻음". 판의 다른 12장에는 '중지 소속'이 없다.
  - 세트 9 '코인 위력을 올리는 기프트': 남겨진 신탁·불완전한 예지안·작품이 된 마에스트로 링 "아군이 사용하는 스킬의 코인 위력 +(8/ 코인 수) (더하기 코인 적용)", 모조발전기 "… 스킬 3의 더하기 코인 위력 +1". 판의 다른 12장 중에는 중지의 규율("타격 유형 기본 스킬의 코인 위력 +1")과 앙갚음 장부 : 번외(위와 같은 문장)이고 중지 묶음이 가져간다.
- 플레이 기록 (사람, 2026-12-11)
  - 처음 판 세트 7(진동·절차탁춘·편성 4번·편성 6번)과 세트 8(선의의 순례·체력 회복·정신력 회복·침잠): "확실히 어렵다". 함정의 집이 미끼 묶음보다 어려운 경우가 있었고(세트 8 침잠), 같은 기준 묶음 둘(편성 4·6번, 체력·정신력 회복)이 있었다. D-037·D-038을 정하고 다시 짰다.
  - 세트 7: 🟨🟨🟦🟨 → 🟩 → 🟨 → 🟦 → 🟪, 실수 1번. 첫 시도의 잔향·폭우·초록빛 결실·찰랑이는 연료통은 넷 다 액체처럼 생긴 아이콘이라 "술잔 세트"로 읽혔다. 마지막 8장 교차 함정(연료통)은 실수를 만들지 못했다.
  - 세트 8: 🟨 → 🟩 → 🟪🟦🟪🟦 → 🟪🟦🟪🟪 → 🟪 → 🟦, 실수 2번. 의도한 흐름 그대로 마지막 8장에서 넝마·머나먼 별이 헷갈리게 했다.
  - 세트 9 첫 판(관통·심야청소·코인 위력·융합): 🟨 → 🟪🟪🟦🟦 → 🟩🟩🟩🟪 → 🟪🟦🟪🟪 → 🟩🟩🟩🟪, 실수 4번으로 졌다. 이전칠자(심야청소 전용 융합)가 심야청소 카드처럼 보여 12장 단계에 딱 4장인 묶음이 없었다. 사람 진단: 테마팩 전용 융합을 테마팩 기프트로 취급하지 않은 것이 원인이고, 흑수·중지가 섞인 심야청소와 제목 '중지'도 헷갈림을 키웠다 → D-039, 지식 순서 보완. 이어 첫 두 줄 틀을 깨려고 소속 묶음으로 다시 짰다.
  - 세트 9: 🟨 → 🟦🟪🟪🟪 → 🟪 → 🟦 → 🟩, 실수 1번. 출혈을 먼저 풀고 코인 위력 묶음이 마지막에 남았다. 코인 위력으로 묶이는 걸 못 찾아 헤맸다.
- 남은 생각
  - 코인 위력처럼 찾기 어려운 효과 묶음의 위치는 피벗을 고정하면 단조로워지니, 세트를 더 만들며 나중에 다시 본다 (사람 판단).
  - 세트 하나 30분 목표는 재지 않았다. 세 세트는 사람과 함께 고치며 만들어 한 세트 시간을 따로 잴 수 없었다.
  - 쉬운 묶음 풀(`docs/PUZZLES.md`)은 사람이 계속 늘린다. 엄지는 데이터에 1장뿐이라 아직 묶음이 안 된다.

### T15. 검증기 경고 추가 — 완료 (2026-12-12)

- 범위: `src/puzzle/validate.ts`와 테스트, `scripts/puzzles-check.test.ts`, `scripts/puzzles-draft.ts`(판정을 검증기 함수로 바꿈)와 테스트, `docs/PUZZLE_DESIGN.md`, `docs/DECISIONS.md`(D-040), `docs/TASKS.md`. 브랜치 `t15-check-warnings`. `puzzles/`·`src/data/`·`src/types.ts`·UI는 건드리지 않았다. 실패 규칙 1~7은 그대로다.
- 결과
  - `puzzles:check`가 경고 둘을 더 낸다 (D-040). 실패가 아니라 종료 코드는 지금처럼 실패가 있을 때만 1이다.
    - 경고 A (값만으로 묶음이 갈림): 티어·키워드가 정확히 4개(무키워드 포함)이고 그 넷이 의도한 묶음 하나와 같은데, 그 묶음 `strict`의 `keyword`·`tier`가 그 값이 아니다.
    - 경고 B (힌트 두 장이 다른 묶음 재료로 만든 융합): 묶음 처음 두 장 중 판 위 다른 묶음 카드를 재료로 하나라도 쓴 융합이 있고, 재료 묶음이 힌트 순서에서 더 뒤다(`level`이 높거나 같은 `level`의 뒤 묶음, D-017).
  - 판정은 `validate.ts`의 `exactFourValues`·`hintFusions`·`hintBefore` 한 곳에 두고, 판 보고서 2절과 6절 (c)도 이 함수를 쓴다. 판 보고서 문구는 검증기도 경고하는 줄에만 '(puzzles:check 경고)'를 붙였다. 6절 (d)(재료의 테마팩)는 경고 B에 넣지 않았다 (D-040).
  - 출력 형식은 죄악 경고와 같다 (`<파일>: 통과` 아래 `  경고: …`, 카드는 `wikiKey(한국어 이름)`). 예: `경고: 묶음 2(융합으로만 나옴)의 힌트 카드 Hearts-powered Jewel(하츠 파워드 쥬얼)은(는) 묶음 1(워프특급 살인사건 테마팩 고유 기프트)의 Cardiovascular Reactive Module(심장 리액트 모듈)을(를) 재료로 만든 융합이다. 그 묶음(level 2)이 힌트 때 아직 안 풀려 있을 수 있다` — 세트 5의 묶음 1·2 `level`을 리뷰 전처럼 메모리에서만 바꿔 돌린 결과다. 파일은 고치지 않았다.
  - 테스트 (가짜 기프트): 경고 A가 나는 판(티어·키워드)·안 나는 판(조건이 그 값, 무키워드 포함)·`tierMin`은 그 값으로 안 봄·4장이 묶음과 다르면 규칙 4 실패만, 경고 B가 나는 판(재료 하나라도)·안 나는 판(재료가 더 낮은 `level`, 셋째 장, 판 밖 재료, 같은 묶음)·같은 `level`이면 `groups` 순서, 경고가 있어도 `runCheck` 종료 코드 0.
- 세트 1~9 새 경고: 없다. 경고는 기존 죄악 경고 7개뿐이다(세트 3 sloth·lust, 5 pride·gluttony, 7 gloom, 8 envy·gluttony). 판 보고서 2절·6절에도 '주의'가 없다.
- 확인 (2026-12-12): `npm run typecheck` 통과, `npm test`(18파일 474개) 통과, `npm run build`(JS 74.14 kB, gzip 19.61 kB. UI는 바뀌지 않았다) 통과, `npm run puzzles:check`(9세트 통과, 실패 0, 종료 코드 0) 통과.
