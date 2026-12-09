# 데이터

기프트 데이터는 세 출처를 결합해 만든다. 아래 내용은 2026-12-09에 실제로 받아 보고 확인한 것이다. "미확인"으로 표시한 것은 작업하면서 확인해야 한다.

## 출처와 역할

| 출처 | 쓰는 값 | 비고 |
|---|---|---|
| 위키 `Module:EgoGift/data` | 티어, 키워드, 죄악 속성, 코스트, 영어 설명, 이미지 이름 | 현재값의 기준. 가장 최신 |
| LocalizeLimbusCompany 저장소 `KR/`, `EN/` | 한국어·영어 이름, 한국어 설명, 클라이언트 ID | 게임 클라이언트 텍스트 그대로 |
| 위키 `api.php` imageinfo | 아이콘 이미지 URL | 파일은 받지 않고 URL만 저장 |
| 위키 `Module:EgoGiftList/data` | 융합 레시피 (`event` 필드) | 6절. 2026-12-09 확인 |
| 위키 `<이름> Theme Pack` 문서 | 테마팩별 고유 기프트 (`ThemePackInfo` 틀의 `unique`) | 6절. 2026-12-09 확인 |
| LocalizeLimbusCompany `EN/MirrorDungeonTheme-*.json` | 테마팩 id → 영어 이름 (위키 테마팩과 한국어 이름을 잇는 키) | 6절, D-023 |
| flaglow/LimbusStaticData | 교차 확인용 | 2025-01 덤프라 낡았다. 현재값으로 쓰지 않는다 |

## 1. 위키 모듈 (`Module:EgoGift/data`)

원문 주소: `https://limbuscompany.wiki.gg/wiki/Module:EgoGift/data?action=raw` (Lua 테이블, 약 46만 자)

### 접근 제약

- Claude 클라우드 작업 공간에서는 wiki.gg 접속이 막혀 있었고, 웹 가져오기 도구로는 `?action=raw`가 robots 규칙에 막혔다.
- 사용자 PC의 브라우저 안에서 `fetch('/wiki/Module:EgoGift/data?action=raw')`는 200으로 받아졌다.
- 사용자 PC의 Node `fetch`로도 받아진다 (2026-12-09, Node 24.21, 기본 User-Agent, HTTP 200, 459,012바이트). 받기: `npx tsx scripts/fetch-wiki.ts` → `data/raw/wiki-egogift-<YYYY-MM-DD>.lua`. 나중에 막히면 브라우저 콘솔에서 받아 같은 이름으로 저장한다.

### 형식

한 줄에 항목 하나:

```lua
return {
	--MD1 / Mirror of the Beginning
	["Hellterfly’s Dream"] = { name = "Hellterfly’s Dream", desc = "...", sin = "wrath", tier = "II", cost = 198, category = "Burn", upgrade = 2 },
	["Hellterfly’s Dream+"] = { name = "Hellterfly’s Dream", desc = "...", sin = "wrath", tier = "II", cost = 198, category = "Burn", imgname = "Hellterfly's Dream" },
```

- 필드: `name`, `desc`, `sin`, `tier`, `cost`, `category`, `upgrade`, `imgname`, 드물게 `status1`·`status2`
- `category`가 없으면 무키워드다.
- 키 끝의 `+`, `++`는 강화 단계라 건너뛴다.
- `(MD)`가 붙은 키는 스토리 던전 기프트의 거울 던전판이다 (예: `Hot ‘n Juicy Drumstick (MD)`). 거울 던전판을 쓴다. 일반판 `X`도 티어가 있으면 버린다 (2026-12-09에 6개, 값이 다른 것도 있다: `Sublimity`는 Bleed, `Sublimity (MD)`는 Slash).
- `--`로 시작하는 줄이 구역 제목이다. 2026-12-09 기준 기본 항목(강화판 제외)은 728개였다. 아래 규칙을 적용하면 475개가 남는다 (Legacy 154, 티어 없음 93, `(MD)` 일반판 6 제외).
- 쓰지 않을 구역: `(Legacy...)`가 붙은 구역들. 옛 시즌 값이라 현재값과 다르다 (예: `Sundered Memory (Legacy MD5)`). Legacy 구역 뒤쪽 하위 제목(`----MD6 / Mirror of Immortality` 등)에는 `(Legacy)`가 없고 키에만 붙어 있다. 그래서 키나 구역 제목 중 하나에 `(Legacy`가 있으면 버린다 (`Entry Ticket`·`Golden Entry Ticket`은 `MD2 ... (Legacy)` 구역 안에 있고 키에는 표시가 없다).
- 스토리 던전·인터발로 구역에는 티어가 없는 항목(스토리 던전용)과 티어가 있는 항목(거울 던전 테마팩용)이 섞여 있다. 티어가 없으면 버린다.
- 미확인: 구역 제목과 실제 소속이 항상 맞는지. 몇몇 구역은 이름과 내용이 어긋나 보였다. 출처 판정에는 구역 제목 대신 테마팩 문서를 쓴다.
- `desc`에는 `{{StatusEffect|Burn|d}}` 같은 위키 틀이 들어 있다. 화면에 내려면 벗겨야 한다.
- 이름에 둥근 따옴표(’ ‘)가 섞여 있다. 결합할 때 곧은 따옴표(')로 정규화한다.

검증된 파싱 방법 (브라우저에서 728개 추출에 성공한 것):

```js
for (const line of raw.split('\n')) {
  const s = line.trim();
  if (s.startsWith('--')) { section = s.slice(2).trim(); continue; }
  const m = s.match(/^\["(.+?)"\]\s*=\s*\{(.*)\},?$/);
  if (!m || /\+$/.test(m[1])) continue;
  const body = m[2].replace(/desc\s*=\s*"((?:[^"\\]|\\.)*)"/, ''); // 설명은 따로 뽑는다
  // body에서 /(\w+)\s*=\s*("((?:[^"\\]|\\.)*)"|[^,]+)/g 로 필드 추출
}
```

## 2. 클라이언트 텍스트 (LocalizeLimbusCompany)

- 저장소: `https://github.com/LocalizeLimbusCompany/LocalizeLimbusCompany` (중국어 번역 프로젝트지만 `KR/`, `EN/`, `JP/` 원문 폴더가 있다)
- 기프트 파일: `KR/EGOgift*.json`, `EN/EGOgift*.json`. 형식 `{"dataList":[{"id":9001,"name":"지옥나비의 꿈","desc":"...","simpleDesc":[...]}]}`. UTF-8 BOM이 있으니 `utf-8-sig`로 읽는다.
- 강화판 ID는 `1xxxx`(+), `2xxxx`(++)이다. 기본 ID만 쓴다.
- 파일명에 `MirrorDungeon`이 들어간 파일을 먼저 읽는다. `EN/EGOgift.json`에는 번역 안 된 한국어 이름이 섞여 있다.
- 같은 기프트가 ID 두 개일 수 있다 (스토리 던전 `1052`, 거울 던전 `9701`). `9xxx`를 쓴다.
- 파일마다 이름이 다른 ID가 있었다 (`9020`: `KR/EGOgift_MirrorDungeon.json`은 `흰 목화`, `EN/EGOgift.json`은 `흰 국화`). MirrorDungeon 파일 값을 쓴다.
- 테마팩 한국어 이름: `KR/MirrorDungeonTheme-*.json` (예: id `1101` = `헬스치킨`). 테마팩과 기프트의 연결은 여기 없다.
- 결합 키: 위키 영어 이름(따옴표 정규화, 소문자) = `EN/` 이름 → ID → `KR/` 이름. 2026-12-09에 퍼즐용 48개는 모두 이렇게 붙었다.
- 원본 파일은 커밋하지 않는다 (D-013). `data/cache/`(git 무시)에 받고, 기본 ID 기프트의 `id`·`nameKo`·`nameEn`·`descKo`와 테마팩 이름만 `data/raw/localize-<커밋해시>.json`으로 추출해 커밋한다.

## 3. 아이콘

- 파일 이름 규칙: `File:<imgname 또는 name> Gift.png`
- 조회: `https://limbuscompany.wiki.gg/api.php?action=query&format=json&prop=imageinfo&iiprop=url&redirects=1&titles=<제목|제목|...>` (한 번에 50개까지). `normalized`·`redirects`를 따라가야 한다.
- 결과 예: `https://limbuscompany.wiki.gg/images/Fragment_of_Hellfire_Gift.png?1d5870` (256×256 PNG). 뒤의 `?해시`까지 그대로 저장한다.
- 조회 결과는 `data/raw/icons-<YYYY-MM-DD>.json` 스냅샷으로 남기고 `data:build`는 이것만 읽는다 (`scripts/fetch-icons.ts`, D-019). 2026-12-09에 위키 기프트 475개 전부 기본 이름으로 URL을 받았다.
- 다른 출처 페이지에서 불러와도 뜨는 것을 확인했다 (리퍼러 있음·없음 둘 다, 2026-12-09). `referrerpolicy="no-referrer"`로 넣는다.
- 위키가 파일 이름을 바꾸면 깨진다. 이미지 오류 시 자리만 남기고 숨긴다.
- Claude 아티팩트 같은 외부 이미지 차단 환경에서는 안 뜬다.

## 4. 값 대응표

키워드 (위키 `category` / 2025 정적 데이터 enum / 한국어):

| 위키 | 옛 enum | 한국어 |
|---|---|---|
| Burn | Combustion | 화상 |
| Bleed | Laceration | 출혈 |
| Tremor | Vibration | 진동 |
| Rupture | Burst | 파열 |
| Sinking | Sinking | 침잠 |
| Poise | Breath | 호흡 |
| Charge | Charge | 충전 |
| Slash | Slash | 참격 |
| Pierce | Penetrate | 관통 |
| Blunt | Hit | 타격 |
| (없음) | None | 무키워드 |

죄악 속성 (위키 `sin` / 옛 enum / 한국어): wrath/CRIMSON/분노, lust/SCARLET/색욕, sloth/AMBER/나태, gluttony/SHAMROCK/탐식, gloom/AZURE/우울, pride/INDIGO/오만, envy/VIOLET/질투

티어: `I`~`V`, 그리고 `EX`(특수).

## 5. 생성물 스키마 (`src/types.ts`의 기준)

```ts
type Keyword = 'burn' | 'bleed' | 'tremor' | 'rupture' | 'sinking' | 'poise' | 'charge' | 'slash' | 'pierce' | 'blunt' | 'none';
type Sin = 'wrath' | 'lust' | 'sloth' | 'gluttony' | 'gloom' | 'pride' | 'envy';
type Tier = 'I' | 'II' | 'III' | 'IV' | 'V' | 'EX';

interface Gift {
  id: number;          // 클라이언트 ID (9xxx 우선)
  wikiKey: string;     // 위키 모듈 키 (예: "Tango Marinade (MD)")
  nameKo: string;
  nameEn: string;
  tier: Tier;
  keyword: Keyword;
  sin: Sin;
  section: string;     // 위키 모듈 구역 제목 (참고용, 출처 판정에 쓰지 않음)
  icon: string | null; // 위키 이미지 URL
  descKo?: string;     // 클라이언트 한국어 설명 (퍼즐 작성·라벨 확인용, 화면에 내지 않음. D-014)
  themePacks?: string[]; // 고유 기프트로 둔 테마팩 한국어 이름들 (trim, 테마팩 id 순). 확인된 경우만 (D-025)
  fusionOf?: number[]; // 융합 전용이면 재료 ID
}

// gifts.json 최상위
interface GiftData {
  generatedAt: string;   // ISO 날짜
  sources: string[];     // 결합에 쓴 data/raw/ 파일 이름들
  gifts: Gift[];
}

// 판정 규칙. 키 뜻은 docs/PUZZLE_DESIGN.md. 여러 키는 AND.
interface Condition {
  keyword?: Keyword;
  notKeyword?: Keyword;
  tier?: Tier;
  tierMin?: Tier;        // EX는 tierMin/tierMax를 만족하지 않는다
  tierMax?: Tier;
  nameHas?: string;      // nameKo 부분 문자열
  themePack?: string;    // 테마팩 한국어 이름. 기프트의 themePacks에 들어 있으면 만족 (D-025)
  fusionOnly?: boolean;
  members?: string[];    // wikiKey 목록 (D-008)
}
interface Predicate { strict: Condition; loose?: Condition; } // loose가 없으면 strict와 같다

// puzzles/*.json 한 파일 (사람이 씀)
interface PuzzleGroup {
  level: 0 | 1 | 2 | 3;
  label: string;
  note: string;          // 함정 해설 한 줄
  members: string[];     // wikiKey 4개 (D-008)
  predicate: Predicate;
}
interface Puzzle {
  id: string;            // 파일 이름과 같은 슬러그. 진행 저장 키 (D-009)
  no: number;            // 공유 문구 번호. 한 번 정하면 바꾸지 않는다
  title: string;
  groups: PuzzleGroup[]; // 4개
  verifiedAt?: string;   // --stamp가 씀 (D-010)
  snapshot?: Record<string, GiftSnapshot>; // wikiKey → 검증 시점 값. --stamp가 씀
}
interface GiftSnapshot {
  tier: Tier;
  keyword: Keyword;
  nameKo: string;        // 이름 묶음·nameHas가 기대는 값
}

// 브라우저 저장 (D-009)
interface SetProgress {
  hash: string;          // groups[i].members(묶음 순서 포함)만의 해시. 다르면 이 세트만 초기화
  order: number[];       // 남은 카드의 Gift.id 순서
  solved: number[];      // 맞힌 묶음 인덱스 (groups 기준)
  missed: number[];      // 실패로 공개된 묶음 인덱스
  mistakes: number;
  guesses: { k: string; g: number[] }[]; // k: 고른 Gift.id 정렬 후 ','로 이음 (중복 제출 판정), g: 고른 카드 각각의 묶음 인덱스 (공유 이모지)
  done: boolean;
  hint?: number;         // 힌트로 공개한 묶음 인덱스 (groups 기준). 키가 있으면 이 세트에서 힌트를 쓴 것 (D-014, D-030)
}
interface SavedState { v: 2; cur: string; sets: Record<string, SetProgress>; } // cur·sets 키는 Puzzle.id
```

`--stamp` 외에는 `puzzles/*.json`을 스크립트가 고치지 않는다.

## 6. 테마팩·융합 출처 (T12)

2026-12-09에 받아 확인했다. 받기는 `scripts/fetch-sources.ts`(`npm run data:fetch`의 마지막 단계), 파싱은 `scripts/parse-sources.ts`, 결합은 `scripts/build-data.ts`.

### 스냅샷

| 파일 | 내용 |
|---|---|
| `data/raw/wiki-egogiftlist-<YYYY-MM-DD>.lua` | `Module:EgoGiftList/data?action=raw` 원문 그대로 (약 35KB) |
| `data/raw/wiki-themepacks-<YYYY-MM-DD>.json` | `{ listedBy, fetchedAt, pages: { <문서 제목>: <ThemePackInfo 틀 원문> \| null } }`. 문서 전체(약 660KB)가 아니라 틀만 남긴다. 이벤트 본문이 고쳐질 때마다 diff가 생기지 않게 하려고서다 |
| `data/raw/themepacks-en-<커밋해시>.json` | `{ "<id>": "<영어 이름>" }`. 로컬라이즈 추출본과 같은 커밋의 `EN/MirrorDungeonTheme-*.json`에서 `id`·`name`만 뽑는다 (D-013과 같은 방식, D-023) |

`data:build`는 셋이 다 있을 때만 출처를 결합한다. 모듈·테마팩 스냅샷 날짜가 위키 스냅샷(`wiki-egogift-<날짜>.lua`)과 다르면 경고한다(`fetch-sources.ts`만 실패한 경우). `pickSources`가 고를 때 하나라도 빠졌으면 경고한다. 영어 이름 파일은 추출본과 커밋 해시가 같은 것만 쓴다.

### 테마팩 문서

- 목록: `api.php?action=query&list=embeddedin&eititle=Template:ThemePackInfo&einamespace=0`. 2026-12-09에 122개였다. `Category:Floor Theme Pack Pages`에는 같은 122개와 목록 문서 2개·하위 분류 4개가 같이 들어 있다. Normal/Hard/Extreme/Long Battle 분류의 문서는 모두 이 122개 안에 있다.
- 원문: `prop=revisions&rvprop=content&rvslots=main`으로 50개씩 받는다. 응답에 `continue`가 있으면(원문 일부 빠짐) 멈춘다.
- 틀 형식:

  ```
  {{ThemePackInfo
  |color=#c72e1f
  |name=Hell's Chicken
  |img=Hell's Chicken Theme Pack.png
  |source=[[Intervallo I: Hell's Chicken]]
  |length=6 nodes
  |normal=2F
  |hard=2F
  |unique=Hot ‘n Juicy Drumstick (MD); Contaminated Needle & Thread (MD); Dry-to-the-Bone Breast (MD); Tango Marinade (MD); Sharp Needle & Thread (MD)
  }}
  ```

- 고유 기프트: 틀의 `unique`를 `;`로 나눈 것이다. 공용 기프트는 섞이지 않는다. 본문 "E.G.O Gift Rates" 표에서 `Unique Gifts`(같은 목록을 `{{GiftList|...}}`로 다시 씀)와 `Featured Gifts`(공용, `{{#invoke:GiftList|Category|MD1}}`처럼 분류로 부름)가 나뉜다. 2026-12-09에 122개 문서 모두 `unique`와 `Unique Gifts` 목록이 같았다(`Yield My Flesh...` 두 문서만 `unique`에서 `(MD)`를 뺐다). `unique`가 없는 문서(감정·키워드 계열 등 45개)는 고유 기프트가 없다.
- 이름은 `(MD)`를 붙이기도 빼기도 한다. 위키 기프트의 `wikiKey`와 `nameEn` 둘 다로 찾는다 (`buildNameIndex`). 서로 다른 기프트가 같은 이름에 걸리면 그 이름은 사전에서 빼고 `data:build` 보고에 낸다. 그 이름을 쓰는 출처 항목만 결합하지 못하고 빌드는 계속한다 (2026-12-09에는 0개).
- 한 기프트가 여러 테마팩의 고유 기프트일 수 있다. 2026-12-09에 고유 기프트 198개 중 54개다. 대부분 원판과 `BokGak`판에 같이 있고(LCB 정기검진, 워프특급 살인사건, 시간살인시간, 20번구의 기적, 심야청소, 육참골단), 몇 개는 서로 다른 테마팩 여럿에 걸친다(`Entangled Fate` 7개, `WB Flask` 5개, 라만차랜드 계열 3개, `Spiderweb Entangled in Red` 4개, `Line 4` 3·4구간 등). `BokGak`판은 클라이언트에서도 따로 id가 있는 별개 테마팩이다(예: `1103` `20번구의 기적`, `1113` `20번구의 기적 BokGak`). 고유 기프트 구성도 다르다(포장용 상자·포장용 끈은 BokGak판에만 있다).

### 위키 테마팩 ↔ 한국어 이름

- 틀의 `name`(앞뒤 공백 제거, 연속 공백 하나로)과 클라이언트 `EN/MirrorDungeonTheme-*.json`의 `name`이 같으면 같은 id다. 그 id로 `KR/MirrorDungeonTheme-*.json`(추출본 `themePacks`)의 한국어 이름을 쓴다(trim, D-016). 문서 제목은 쓰지 않는다(`Line 4 - Section 4 Theme Pack`의 `name`은 `Line 4 - Section #4`).
- `Gift.themePacks`: 이은 테마팩 중 그 기프트를 `unique`에 둔 것의 한국어 이름(trim)을 테마팩 id 순으로 담는다 (D-025). 클라이언트에 없는 테마팩은 담지 않는다. 2026-12-09에 183개 기프트에 붙었다(하나 129개, 둘 이상 54개).
- 2026-12-09: 122개 중 117개가 하나씩 이어졌고, 클라이언트 117개도 전부 쓰였다. 못 이은 5개(`An Anarchy of Colors`, `Creed of Preservation`, `Readvent of Gluttony`, `Storefront Campout`, `The Wedge in the Wake of Dawnbreak`)는 클라이언트 텍스트에 아직 없는 테마팩이다. T4의 결합 실패 19개(MD8·발푸르기스 10)와 같은 원인이다.

### `Module:EgoGiftList/data`

```lua
local p = {}
p.MainGifts = {
	{ gift = "Hellterfly’s Dream", event = "[[Ardor Blossom Moth]]" },
	{ gift = "Little and To-be-Naughty Plushie" },
	{ gift = "Reminiscence", event = "'''Fuse E.G.O Gifts:''' <br> Pendant of Nostalgia, and Recollection of a Certain Day" },
	{ gift = "A Certain Philosophy", event = 'When "failing" a Fusion with ...' },
}
p.ThemedGifts = {
	{ gift = "Hot ‘n Juicy Drumstick (MD)", event = "Hell's Chicken" },
	{ gift = "La Manchaland All-day Pass (MD)", event = "La Manchaland Re-opening <br> The Infinite Procession <br> The Dream Ending" },
	{ gift = "Gift", event = "'''Fuse E.G.O Gifts:''' <br> Packaging Box, and Packaging Ribbon" },
}
p.ExtremeGifts = { ... }   p.CursedGifts = { ... }
p.FusionGifts = { -- WIP (비어 있음)
p.EnchancableGifts = { "Rusted Muzzle", ... }   -- 이름만 나열
p.StoryGifts = { -- WIP
```

- 한 줄에 `{ gift = "...", event = "..." }` 하나. 파서는 이 형식이 아닌 항목(필드 순서가 다르거나 여러 줄에 걸친 것)을 만나면 멈춘다. 빠진 항목이 다른 획득 경로이면 `fusionOf`가 잘못 붙기 때문이다. `event`는 없거나, 큰따옴표 또는 작은따옴표 문자열이다. 표는 `MainGifts` 216, `ThemedGifts` 230, `ExtremeGifts` 14, `CursedGifts` 8항목(2026-12-09). 같은 기프트가 두 번 나오기도 한다(`Hollow Pride`, `Pride of the Knight`).
- `event`는 획득 경로다: 이상 현상 이벤트 링크(`[[...]]`), 테마팩 영어 이름(`<br>`로 여럿), 융합 레시피, 기타 문장.
- 융합 레시피: `'''Fuse E.G.O Gifts:''' <br> A, B, and C`. `<br>` 앞뒤 공백이 없기도 하다. 재료 구분은 `, and ` / `, ` / ` and `가 섞여 있다. 기프트 이름에도 쉼표와 `and`가 들어 있어(`Once, A Blessing`, `Blood, Sweat, and Tears`) 구분자로 자르지 않는다. 위키 기프트 이름 사전으로 나눌 수 있는 방법을 모두 세어 한 가지일 때만 쓴다 (`segmentIngredients`). 재료 이름도 `(MD)`를 빼고 쓰기도 한다(`Rusted Hilt`).
- 2026-12-09: 레시피 60개(`MainGifts` 21, `ThemedGifts` 39) 중 59개를 나눴다. 못 나눈 1개는 위키 오타다(`Everlasting Chains of Bond`의 재료 `Enh, Tattoos - The Middle`, 실제 이름은 `Enh. Tattoos - The Middle`). 자동으로 고치지 않는다.
- `ThemedGifts`의 테마팩 이름은 테마팩 문서보다 덜 완전하다: 원판만 적고 BokGak판은 빼거나(두 출처가 다른 기프트 대부분이 이 경우), 문서에만 있는 테마팩(`Pilgrimage of Compassion` 등 10개)이 있다. 테마팩 소속은 문서로 판정하고 이 필드는 쓰지 않는다.

### `fusionOf`를 붙이는 규칙 (D-024)

검증기의 `fusionOnly`는 `fusionOf`가 비어 있지 않은지를 본다. 그래서 `fusionOf`는 "융합으로만 나온다"는 주장이다. 모듈은 기프트마다 획득 경로 하나만 적으므로, 레시피가 있다는 것만으로는 융합 전용이라고 할 수 없다. 다음을 모두 만족할 때만 붙인다.

1. 재료를 한 가지로만 나눌 수 있다.
2. 결과와 재료가 전부 `gifts.json`에 있다. 일부 재료만 붙이지 않는다.
3. 결과가 어느 테마팩 문서의 `unique`에도 없다.
4. 모듈에 같은 결과의 다른 항목(융합 아닌 `event`, 또는 `event` 없이 이름만 있는 일반 획득 항목)이 없다.
5. 같은 결과의 레시피가 하나다. 재료를 나누지 못한 레시피도 센다.

`fusionOf`는 재료 `Gift.id`를 모듈에 적힌 순서대로 담는다. 2026-12-09: 60개 중 58개에 붙였다. 못 붙인 2개는 위 오타 1개와 결과가 결합 실패인 `Wuthering Heights`(MD8) 1개다. 3·4·5번에 걸린 것은 없다.

남는 한계: 위키가 적지 않은 다른 획득 경로(예: 상점 진열)가 있으면 이 데이터로는 모른다. 클라이언트 설명(`descKo`)에는 융합 관련 문구가 없다(2026-12-09, "융합" 0건).
