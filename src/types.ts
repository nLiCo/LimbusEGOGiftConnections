// docs/DATA.md 5절 스키마를 그대로 옮긴 공용 타입. T2·T3·T5·T6이 공유한다.
// 고치려면 문서와 함께 고치고 사람에게 알린다.

export type Keyword = 'burn' | 'bleed' | 'tremor' | 'rupture' | 'sinking' | 'poise' | 'charge' | 'slash' | 'pierce' | 'blunt' | 'none';
export type Sin = 'wrath' | 'lust' | 'sloth' | 'gluttony' | 'gloom' | 'pride' | 'envy';
export type Tier = 'I' | 'II' | 'III' | 'IV' | 'V' | 'EX';

export interface Gift {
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
export interface GiftData {
  generatedAt: string;   // ISO 날짜
  sources: string[];     // 결합에 쓴 data/raw/ 파일 이름들
  gifts: Gift[];
}

// 판정 규칙. 키 뜻은 docs/PUZZLE_DESIGN.md. 여러 키는 AND.
export interface Condition {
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
export interface Predicate { strict: Condition; loose?: Condition; } // loose가 없으면 strict와 같다

// puzzles/*.json 한 파일 (사람이 씀)
export interface PuzzleGroup {
  level: 0 | 1 | 2 | 3;
  label: string;
  note: string;          // 함정 해설 한 줄
  members: string[];     // wikiKey 4개 (D-008)
  predicate: Predicate;
}
export interface Puzzle {
  id: string;            // 파일 이름과 같은 슬러그. 진행 저장 키 (D-009)
  no: number;            // 공유 문구 번호. 한 번 정하면 바꾸지 않는다
  title: string;
  groups: PuzzleGroup[]; // 4개
  verifiedAt?: string;   // --stamp가 씀 (D-010)
  snapshot?: Record<string, GiftSnapshot>; // wikiKey → 검증 시점 값. --stamp가 씀
}
export interface GiftSnapshot {
  tier: Tier;
  keyword: Keyword;
  nameKo: string;        // 이름 묶음·nameHas가 기대는 값
}

// 브라우저 저장 (D-009)
export interface SetProgress {
  hash: string;          // groups[i].members(묶음 순서 포함)만의 해시. 다르면 이 세트만 초기화
  order: number[];       // 남은 카드의 Gift.id 순서
  solved: number[];      // 맞힌 묶음 인덱스 (groups 기준)
  missed: number[];      // 실패로 공개된 묶음 인덱스
  mistakes: number;
  guesses: { k: string; g: number[] }[]; // k: 고른 Gift.id 정렬 후 ','로 이음 (중복 제출 판정), g: 고른 카드 각각의 묶음 인덱스 (공유 이모지)
  done: boolean;
  hint?: number;         // 힌트로 공개한 묶음 인덱스 (groups 기준). 키가 있으면 이 세트에서 힌트를 쓴 것 (D-014, D-030)
}
export interface SavedState { v: 2; cur: string; sets: Record<string, SetProgress>; } // cur·sets 키는 Puzzle.id
