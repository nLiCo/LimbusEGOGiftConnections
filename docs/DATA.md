# 데이터

기프트 데이터는 세 출처를 결합해 만든다. 아래 내용은 2026-12-09에 실제로 받아 보고 확인한 것이다. "미확인"으로 표시한 것은 작업하면서 확인해야 한다.

## 출처와 역할

| 출처 | 쓰는 값 | 비고 |
|---|---|---|
| 위키 `Module:EgoGift/data` | 티어, 키워드, 죄악 속성, 코스트, 영어 설명, 이미지 이름 | 현재값의 기준. 가장 최신 |
| LocalizeLimbusCompany 저장소 `KR/`, `EN/` | 한국어·영어 이름, 한국어 설명, 클라이언트 ID | 게임 클라이언트 텍스트 그대로 |
| 위키 `api.php` imageinfo | 아이콘 이미지 URL | 파일은 받지 않고 URL만 저장 |
| 위키 `Module:EgoGiftList/data` | 융합 레시피 (`event` 필드) | 미확인: 전체 구조는 아직 안 봄 |
| 위키 `<이름> Theme Pack` 문서 | 테마팩별 고유 기프트 | 헬스치킨만 확인함 |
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
  themePack?: string;  // 확인된 경우만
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
  themePack?: string;    // 테마팩 한국어 이름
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
}
interface SavedState { v: 2; cur: string; sets: Record<string, SetProgress>; } // cur·sets 키는 Puzzle.id
```

`--stamp` 외에는 `puzzles/*.json`을 스크립트가 고치지 않는다.
