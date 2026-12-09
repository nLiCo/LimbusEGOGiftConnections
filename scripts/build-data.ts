// 위키 파싱 결과 + 클라이언트 추출본 + 아이콘 스냅샷을 결합해 src/data/gifts.json을 만든다 (T4).
// 테마팩·융합 출처 스냅샷이 있으면 themePacks·fusionOf를 붙인다 (T12, D-023·D-024·D-025).
// 네트워크를 쓰지 않는다. 입력은 전부 data/raw/의 스냅샷이다 (D-019).
// 실행은 `npm run data:build` (scripts/data-build.ts).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeKey } from '../src/keys.ts';
import type { Gift, GiftData } from '../src/types.ts';
import { wikiContentHash, type IconEntry, type IconSnapshot } from './fetch-icons.ts';
import type { LocalizeExtract } from './fetch-localize.ts';
import { resolveGiftId, type GiftName } from './names.ts';
import {
  buildNameIndexReport,
  fusionText,
  nameKey,
  packsByMember,
  parseEgoGiftList,
  parseFusionRecipes,
  parseThemePackSnapshot,
  resolveThemePacks,
  type GiftListEntry,
  type NameCollision,
  type ThemePackPage,
  type ThemePackSnapshot,
} from './parse-sources.ts';
import { parseWikiEgoGift, type WikiGift } from './parse-wiki.ts';

/**
 * 결합 실패 이유.
 * - ambiguous: 영어 이름이 ID 여럿에 걸린다 (resolveGiftId가 던짐, D-016)
 * - spelling: 그대로는 없지만 기호·공백·따옴표·&를 무시하면 걸리는 후보가 있다. 자동으로 붙이지 않는다
 * - md: `(MD)` 키인데 클라이언트에 그 이름이 없다
 * - notInClient: 클라이언트 추출본에 비슷한 이름도 없다
 */
export type JoinFailureReason = 'ambiguous' | 'spelling' | 'md' | 'notInClient';

export const FAILURE_LABEL: Record<JoinFailureReason, string> = {
  ambiguous: '이름이 여러 ID에 걸림',
  spelling: '따옴표·철자 차이 (후보 있음, 자동 결합 안 함)',
  md: '(MD)판 이름이 클라이언트에 없음',
  notInClient: '클라이언트 추출본에 없음',
};

export interface JoinFailure {
  wikiKey: string;
  nameEn: string;
  section: string;
  reason: JoinFailureReason;
  /** spelling·ambiguous일 때 걸린 클라이언트 ID */
  candidates: number[];
}

/** 테마팩·융합 출처 (T12). 없으면 fusionOf를 붙이지 않고 출처 보고도 없다. */
export interface ProvenanceInput {
  /** Module:EgoGiftList/data 항목 */
  giftList: readonly GiftListEntry[];
  /** ThemePackInfo 틀이 있는 테마팩 문서 */
  themePackPages: readonly ThemePackPage[];
  /** 클라이언트 테마팩 id → 영어 이름 (themepacks-en-<커밋해시>.json) */
  themeNamesEn: Record<string, string>;
  /** 클라이언트 테마팩 id → 한국어 이름 (로컬라이즈 추출본 themePacks, 공백 그대로) */
  themeNamesKo: Record<string, string>;
}

export interface BuildInput {
  wiki: readonly WikiGift[];
  names: readonly GiftName[];
  icons: Record<string, IconEntry>;
  /** 결합에 쓴 data/raw/ 파일 이름들 */
  sources: readonly string[];
  provenance?: ProvenanceInput;
}

/**
 * fusionOf를 붙이지 못한 이유.
 * - unparsed: 재료 문자열을 위키 기프트 이름으로 나누지 못함 (위키 오타 등)
 * - ambiguous: 나누는 방법이 둘 이상
 * - resultUnknown: 결과 이름이 위키 기프트 목록에 없음
 * - resultNotJoined / ingredientNotJoined: 결과·재료가 gifts.json에 없음 (클라이언트 결합 실패)
 * - inThemePack: 결과가 테마팩 고유 기프트로도 올라 있음 (융합 전용이라고 할 수 없음)
 * - otherEvent: 모듈에 같은 기프트의 다른(융합 아닌) 획득 경로가 있음
 * - multipleRecipes: 같은 결과에 레시피가 둘 이상
 */
export type FusionFailureReason =
  | 'unparsed' | 'ambiguous' | 'resultUnknown' | 'resultNotJoined' | 'ingredientNotJoined'
  | 'inThemePack' | 'otherEvent' | 'multipleRecipes';

export const FUSION_FAILURE_LABEL: Record<FusionFailureReason, string> = {
  unparsed: '재료를 기프트 이름으로 나누지 못함',
  ambiguous: '재료를 나누는 방법이 둘 이상',
  resultUnknown: '결과가 위키 기프트 목록에 없음',
  resultNotJoined: '결과가 gifts.json에 없음 (결합 실패)',
  ingredientNotJoined: '재료가 gifts.json에 없음 (결합 실패)',
  inThemePack: '결과가 테마팩 고유 기프트로도 올라 있음',
  otherEvent: '모듈에 융합 아닌 획득 경로도 있음',
  multipleRecipes: '레시피가 둘 이상',
};

export interface FusionFailure {
  /** 모듈에 적힌 결과 이름 */
  result: string;
  reason: FusionFailureReason;
  detail: string;
}

/**
 * 테마팩 문서를 클라이언트 테마팩과 잇지 못한 이유.
 * - notInClient: 틀의 name과 같은 영어 이름이 클라이언트에 없음
 * - ambiguous: 같은 영어 이름이 클라이언트 id 여럿에 있음
 * - noKoName: 영어 이름으로 id는 찾았는데 한국어 이름이 없음
 */
export type ThemePackFailureReason = 'notInClient' | 'ambiguous' | 'noKoName';

export const THEMEPACK_FAILURE_LABEL: Record<ThemePackFailureReason, string> = {
  notInClient: '클라이언트에 같은 영어 이름이 없음',
  ambiguous: '같은 영어 이름이 클라이언트 id 여럿에 걸림',
  noKoName: '한국어 이름이 없음',
};

export interface ThemePackLink {
  title: string;
  /** 틀의 name (trim) */
  nameEn: string;
  /** 클라이언트 테마팩 id. 못 이으면 undefined */
  id?: number;
  /** 한국어 이름 (trim, D-016). 못 이으면 undefined */
  nameKo?: string;
  failure?: ThemePackFailureReason;
  /** 고유 기프트 wikiKey */
  members: string[];
}

export interface ProvenanceReport {
  /** 위키 기프트 둘 이상에 걸려 이름 사전에서 뺀 이름. 이 이름을 쓰는 출처 항목은 아래 실패 목록에 나온다 */
  nameCollisions: NameCollision[];
  themePacks: {
    links: ThemePackLink[];
    /** 고유 기프트 이름이 위키 기프트 목록에 없음 */
    unknownMembers: { title: string; name: string }[];
    /** 고유 기프트가 gifts.json에 없음 (클라이언트 결합 실패) */
    notJoinedMembers: { title: string; wikiKey: string }[];
    /** gifts.json 기프트별 소속 테마팩 한국어 이름 (id 오름차순, 이름은 테마팩 id 순). 이은 테마팩만. Gift.themePacks와 같다 */
    membership: { id: number; wikiKey: string; packs: string[] }[];
  };
  fusion: {
    /** 모듈에 있는 융합 레시피 수 (파싱 실패 포함) */
    recipes: number;
    /** fusionOf를 붙인 기프트 수 */
    attached: number;
    failures: FusionFailure[];
  };
}

export interface BuildResult {
  data: GiftData;
  failures: JoinFailure[];
  /** 결합된 기프트 중 아이콘 URL이 없는 wikiKey (스냅샷에 null이거나 스냅샷에 아예 없음) */
  missingIcons: string[];
  /** 결합된 기프트 중 아이콘 스냅샷에 항목이 없는 wikiKey (위키 스냅샷과 아이콘 스냅샷이 어긋남) */
  notInIconSnapshot: string[];
  /** 어떤 위키 기프트와도 결합되지 않은 클라이언트 ID */
  unusedClientIds: number[];
  /** 테마팩·융합 출처 결합 결과. 입력에 provenance가 없으면 undefined */
  provenance?: ProvenanceReport;
}

/** 비교용 느슨한 키: normalizeKey 뒤 &→and, 글자·숫자 말고 전부 지운다. */
export function looseKey(s: string): string {
  return normalizeKey(s).replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, '');
}

function classify(g: WikiGift, names: readonly GiftName[]): Omit<JoinFailure, 'wikiKey' | 'nameEn' | 'section'> | undefined {
  let id: number | undefined;
  try {
    id = resolveGiftId(names as GiftName[], g.nameEn);
  } catch {
    // resolveGiftId와 같은 규칙: 9xxx가 있으면 9xxx끼리만 모호한 것이다. 고르지 않을 ID는 후보로 내지 않는다.
    const key = normalizeKey(g.nameEn);
    const ids = names.filter((n) => normalizeKey(n.nameEn) === key).map((n) => n.id).sort((a, b) => a - b);
    const mirror = ids.filter((id) => id >= 9000);
    return { reason: 'ambiguous', candidates: mirror.length > 0 ? mirror : ids };
  }
  if (id !== undefined) return undefined;
  const loose = looseKey(g.nameEn);
  const near = names.filter((n) => looseKey(n.nameEn) === loose).map((n) => n.id).sort((a, b) => a - b);
  if (near.length > 0) return { reason: 'spelling', candidates: near };
  if (g.wikiKey.endsWith(' (MD)')) return { reason: 'md', candidates: [] };
  return { reason: 'notInClient', candidates: [] };
}

/** 소스 파일 이름 중 가장 늦은 YYYY-MM-DD. 같은 입력이면 같은 값이라 다시 만들어도 diff가 없다 (D-019). */
export function generatedAtFrom(sources: readonly string[]): string {
  const dates = sources.flatMap((s) => s.match(/\d{4}-\d{2}-\d{2}/g) ?? []).sort();
  const last = dates.at(-1);
  if (!last) throw new Error(`소스 파일 이름에 날짜가 없다: ${sources.join(', ')}`);
  return last;
}

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function buildGiftData(input: BuildInput): BuildResult {
  const seenKeys = new Map<string, string>();
  for (const g of input.wiki) {
    const k = normalizeKey(g.wikiKey);
    const prev = seenKeys.get(k);
    if (prev !== undefined) throw new Error(`wikiKey가 정규화 후 겹친다: "${prev}", "${g.wikiKey}"`);
    seenKeys.set(k, g.wikiKey);
  }
  const nameById = new Map(input.names.map((n) => [n.id, n]));
  const iconByKey = new Map(Object.entries(input.icons).map(([k, v]) => [normalizeKey(k), v]));

  const gifts: Gift[] = [];
  const failures: JoinFailure[] = [];
  const missingIcons: string[] = [];
  const notInIconSnapshot: string[] = [];
  const keyById = new Map<number, string>();

  for (const g of input.wiki) {
    const fail = classify(g, input.names);
    if (fail) {
      failures.push({ wikiKey: g.wikiKey, nameEn: g.nameEn, section: g.section, ...fail });
      continue;
    }
    const id = resolveGiftId(input.names as GiftName[], g.nameEn)!;
    const dup = keyById.get(id);
    if (dup !== undefined) throw new Error(`위키 기프트 둘이 같은 ID ${id}에 붙는다: "${dup}", "${g.wikiKey}"`);
    keyById.set(id, g.wikiKey);

    const n = nameById.get(id)!;
    const iconEntry = iconByKey.get(normalizeKey(g.wikiKey));
    if (iconEntry === undefined) notInIconSnapshot.push(g.wikiKey);
    const icon = iconEntry?.url ?? null;
    if (icon === null) missingIcons.push(g.wikiKey);

    // 필드 순서는 docs/DATA.md 5절. 값이 없는 선택 필드는 넣지 않는다.
    const gift: Gift = {
      id,
      wikiKey: g.wikiKey,
      nameKo: n.nameKo,
      nameEn: n.nameEn,
      tier: g.tier,
      keyword: g.keyword,
      sin: g.sin,
      section: g.section,
      icon,
    };
    if (n.descKo !== '') gift.descKo = n.descKo;
    gifts.push(gift);
  }

  const provenance = input.provenance ? attachProvenance(input.provenance, input.wiki, gifts) : undefined;

  gifts.sort((a, b) => a.id - b.id);
  failures.sort((a, b) => byCodeUnit(a.reason, b.reason) || byCodeUnit(a.wikiKey, b.wikiKey));
  missingIcons.sort(byCodeUnit);
  notInIconSnapshot.sort(byCodeUnit);
  const sources = [...input.sources].sort(byCodeUnit);
  const unusedClientIds = input.names.map((n) => n.id).filter((id) => !keyById.has(id)).sort((a, b) => a - b);

  return {
    data: { generatedAt: generatedAtFrom(sources), sources, gifts },
    failures,
    missingIcons,
    notInIconSnapshot,
    unusedClientIds,
    ...(provenance ? { provenance } : {}),
  };
}

/** 테마팩 문서의 영어 이름 → 클라이언트 테마팩 id·한국어 이름 (D-023) */
function linkThemePacks(pages: readonly ThemePackPage[], p: ProvenanceInput, index: ReturnType<typeof buildNameIndexReport>['index']) {
  const idsByEn = new Map<string, number[]>();
  for (const [id, name] of Object.entries(p.themeNamesEn)) {
    const k = nameKey(name);
    idsByEn.set(k, [...(idsByEn.get(k) ?? []), Number(id)]);
  }
  const { packs, unknown } = resolveThemePacks(pages, index);
  const links: ThemePackLink[] = packs.map((pack) => {
    const ids = idsByEn.get(nameKey(pack.name)) ?? [];
    const base = { title: pack.title, nameEn: pack.name, members: pack.members };
    if (ids.length === 0) return { ...base, failure: 'notInClient' as const };
    if (ids.length > 1) return { ...base, failure: 'ambiguous' as const };
    const ko = p.themeNamesKo[String(ids[0])];
    if (ko === undefined || ko.trim() === '') return { ...base, id: ids[0], failure: 'noKoName' as const };
    return { ...base, id: ids[0], nameKo: ko.trim() };
  });
  return { links, unknown, packs };
}

/**
 * gifts(결합된 기프트)에 themePacks(D-025)와 fusionOf(D-024)를 이 순서로 붙인다. gifts를 고친다.
 * themePacks는 이은 테마팩(한국어 이름 trim, 테마팩 id 순)만 담는다.
 * fusionOf는 융합 전용임을 뜻하므로(검증기 fusionOnly) 다음을 모두 만족할 때만 붙인다:
 * 재료를 한 가지로만 나눌 수 있음, 결과·재료가 전부 gifts.json에 있음, 결과가 어느 테마팩 고유 기프트에도 없음,
 * 모듈에 그 결과의 융합 아닌 획득 경로가 없음, 레시피가 하나. 재료 일부만 붙이지 않는다.
 */
function attachProvenance(p: ProvenanceInput, wiki: readonly WikiGift[], gifts: Gift[]): ProvenanceReport {
  const { index, collisions: nameCollisions } = buildNameIndexReport(wiki);
  const byKey = new Map(gifts.map((g) => [g.wikiKey, g]));
  const wikiKeys = new Set(wiki.map((g) => g.wikiKey));

  // ---- 테마팩 ----
  const { links, unknown, packs } = linkThemePacks(p.themePackPages, p, index);
  const notJoinedMembers: { title: string; wikiKey: string }[] = [];
  for (const l of links) for (const m of l.members) if (!byKey.has(m)) notJoinedMembers.push({ title: l.title, wikiKey: m });
  const koById = new Map<number, string>();
  for (const l of links) if (l.id !== undefined && l.nameKo !== undefined) koById.set(l.id, l.nameKo);
  const memberPacks = new Map<string, number[]>();
  for (const l of links) {
    if (l.nameKo === undefined) continue;
    for (const m of l.members) memberPacks.set(m, [...new Set([...(memberPacks.get(m) ?? []), l.id!])]);
  }
  const membership = [...memberPacks]
    .filter(([k]) => byKey.has(k))
    .map(([k, ids]) => ({ id: byKey.get(k)!.id, wikiKey: k, packs: ids.sort((a, b) => a - b).map((id) => koById.get(id)!) }))
    .sort((a, b) => a.id - b.id);
  // 필드 순서(DATA.md 5절): descKo 다음 themePacks, 그다음 fusionOf
  for (const m of membership) byKey.get(m.wikiKey)!.themePacks = m.packs;

  // ---- 융합 ----
  const { recipes, failures: parseFailures } = parseFusionRecipes(p.giftList, index);
  const failures: FusionFailure[] = parseFailures.map((f) => ({
    result: f.result,
    reason: f.reason,
    detail: f.reason === 'ambiguous' ? `${f.text} → ${f.options!.map((o) => o.join(' + ')).join(' / ')}` : f.text,
  }));
  const inPacks = packsByMember(packs);
  // 레시피 수는 파싱에 실패한 융합 항목까지 센다. 둘째 레시피가 오타라도 "레시피 하나" 조건을 지키기 위해서다 (D-024)
  const recipeCount = new Map<string, number>();
  for (const e of p.giftList) {
    if (fusionText(e.event) === undefined) continue;
    const key = index.get(nameKey(e.gift));
    if (key !== undefined) recipeCount.set(key, (recipeCount.get(key) ?? 0) + 1);
  }
  const otherEvents = (key: string): GiftListEntry[] =>
    // event가 없는 항목(일반 획득)도 다른 경로다
    p.giftList.filter((e) => index.get(nameKey(e.gift)) === key && fusionText(e.event) === undefined);

  let attached = 0;
  for (const r of recipes) {
    const fail = (reason: FusionFailureReason, detail: string) => failures.push({ result: r.result, reason, detail });
    if (r.resultKey === undefined || !wikiKeys.has(r.resultKey)) { fail('resultUnknown', r.text); continue; }
    const result = byKey.get(r.resultKey);
    if (!result) { fail('resultNotJoined', r.resultKey); continue; }
    const missing = r.ingredients.filter((k) => !byKey.has(k));
    if (missing.length > 0) { fail('ingredientNotJoined', missing.join(', ')); continue; }
    if (recipeCount.get(r.resultKey)! > 1) { fail('multipleRecipes', r.text); continue; }
    const packTitles = inPacks.get(r.resultKey);
    if (packTitles) { fail('inThemePack', packTitles.join(', ')); continue; }
    const other = otherEvents(r.resultKey);
    if (other.length > 0) { fail('otherEvent', other.map((e) => `${e.list}: ${e.event ?? '(event 없음)'}`).join(' / ')); continue; }
    result.fusionOf = r.ingredients.map((k) => byKey.get(k)!.id);
    attached++;
  }
  failures.sort((a, b) => byCodeUnit(a.reason, b.reason) || byCodeUnit(a.result, b.result));

  return {
    nameCollisions,
    themePacks: { links, unknownMembers: unknown, notJoinedMembers, membership },
    fusion: { recipes: recipes.length + parseFailures.length, attached, failures },
  };
}

/** 같은 입력이면 같은 바이트 (2칸 들여쓰기, LF, 끝 줄바꿈) */
export function serializeGiftData(data: GiftData): string {
  return JSON.stringify(data, null, 2) + '\n';
}

// ---- 파일 입출력 ----

function pickLatest(rawDir: string, re: RegExp, hint: string): string {
  const files = readdirSync(rawDir).filter((f) => re.test(f)).sort();
  const last = files.at(-1);
  if (!last) throw new Error(`${rawDir}에 ${hint}가 없다. npm run data:fetch로 받는다.`);
  return last;
}

/** 결합에 쓸 data/raw/ 파일 이름. 출처 세 개(T12)는 셋 다 있을 때만 쓴다. */
export interface RawSources {
  wiki: string;
  localize: string;
  icons: string;
  /** wiki-egogiftlist-<날짜>.lua (융합 레시피) */
  giftList?: string;
  /** wiki-themepacks-<날짜>.json (테마팩 고유 기프트) */
  themePacks?: string;
  /** themepacks-en-<커밋해시>.json (클라이언트 영어 테마팩 이름, 추출본과 같은 커밋) */
  themeNamesEn?: string;
}

function pickLatestOptional(rawDir: string, re: RegExp): string | undefined {
  return readdirSync(rawDir).filter((f) => re.test(f)).sort().at(-1);
}

/**
 * data/raw/에서 결합에 쓸 스냅샷을 고른다 (위키·아이콘·출처는 최신 날짜, 추출본은 하나).
 * 영어 테마팩 이름은 추출본과 커밋 해시가 같은 것만 쓴다.
 */
export function pickSources(rawDir: string): RawSources {
  const wiki = pickLatest(rawDir, /^wiki-egogift-\d{4}-\d{2}-\d{2}\.lua$/, 'wiki-egogift-<날짜>.lua');
  const locs = readdirSync(rawDir).filter((f) => /^localize-[0-9a-f]{40}\.json$/.test(f));
  if (locs.length !== 1) {
    throw new Error(`${rawDir}에 localize-<커밋해시>.json이 정확히 하나 있어야 한다 (D-016). 지금 ${locs.length}개: ${locs.join(', ')}`);
  }
  const icons = pickLatest(rawDir, /^icons-\d{4}-\d{2}-\d{2}\.json$/, 'icons-<날짜>.json (아이콘 스냅샷)');
  const src: RawSources = { wiki, localize: locs[0]!, icons };
  const giftList = pickLatestOptional(rawDir, /^wiki-egogiftlist-\d{4}-\d{2}-\d{2}\.lua$/);
  const themePacks = pickLatestOptional(rawDir, /^wiki-themepacks-\d{4}-\d{2}-\d{2}\.json$/);
  const enName = locs[0]!.replace(/^localize-/, 'themepacks-en-');
  const themeNamesEn = readdirSync(rawDir).includes(enName) ? enName : undefined;
  if (giftList) src.giftList = giftList;
  if (themePacks) src.themePacks = themePacks;
  if (themeNamesEn) src.themeNamesEn = themeNamesEn;
  return src;
}

/**
 * data/raw/를 읽어 결합한다. 쓰지는 않는다. 파일을 안 주면 pickSources로 고르고,
 * 그때 출처 스냅샷(T12)이 빠져 있으면 경고한다. 파일을 직접 주면서 출처를 빼면 경고 없이 출처 없이 만든다.
 */
export function buildFromRaw(rawDir: string, given?: RawSources): BuildResult & { warnings: string[] } {
  const src = given ?? pickSources(rawDir);
  const read = (f: string) => readFileSync(join(rawDir, f), 'utf8').replace(/^\ufeff/, '');
  const wikiText = read(src.wiki);
  const wiki = parseWikiEgoGift(wikiText).gifts;
  const extract = JSON.parse(read(src.localize)) as LocalizeExtract;
  const iconSnap = JSON.parse(read(src.icons)) as IconSnapshot;

  // 파일 이름만 보면 같은 날짜에 덮어쓴 위키 스냅샷을 못 가린다. 내용 해시로 비교한다 (D-019).
  const warnings: string[] = [];
  if (iconSnap.wikiSha256 === undefined) {
    warnings.push(`아이콘 스냅샷(${src.icons})에 wikiSha256이 없어 어느 위키 스냅샷으로 만들었는지 확인할 수 없다. npm run data:fetch로 다시 받는다.`);
  } else if (iconSnap.wikiSha256 !== wikiContentHash(wikiText)) {
    warnings.push(`아이콘 스냅샷(${src.icons})은 지금 ${src.wiki}와 다른 위키 내용으로 만들었다 (기록된 파일 ${iconSnap.wikiSnapshot}). 아이콘이 낡았거나 빠졌을 수 있다. npm run data:fetch로 다시 받는다.`);
  }

  const sources = [src.wiki, src.localize, src.icons];
  let provenance: ProvenanceInput | undefined;
  const prov = [src.giftList, src.themePacks, src.themeNamesEn];
  if (prov.every((f) => f !== undefined)) {
    const snap = JSON.parse(read(src.themePacks!)) as ThemePackSnapshot;
    const { pages, noInfobox } = parseThemePackSnapshot(snap);
    if (noInfobox.length > 0) warnings.push(`테마팩 스냅샷(${src.themePacks})에 ThemePackInfo 틀이 없는 문서: ${noInfobox.join(', ')}`);
    provenance = {
      giftList: parseEgoGiftList(read(src.giftList!)),
      themePackPages: pages,
      themeNamesEn: JSON.parse(read(src.themeNamesEn!)) as Record<string, string>,
      themeNamesKo: extract.themePacks,
    };
    sources.push(src.giftList!, src.themePacks!, src.themeNamesEn!);
    // data:fetch 마지막 단계(fetch-sources.ts)만 실패하면 새 위키와 옛 출처가 섞인다. 날짜로 가린다
    const day = (f: string) => /\d{4}-\d{2}-\d{2}/.exec(f)?.[0];
    const stale = [src.giftList!, src.themePacks!].filter((f) => day(f) !== day(src.wiki));
    if (stale.length > 0) {
      warnings.push(`출처 스냅샷 날짜가 위키 스냅샷(${src.wiki})과 다르다: ${stale.join(', ')}. 출처가 낡았을 수 있다. npm run data:fetch로 다시 받는다.`);
    }
  } else if (given === undefined) {
    warnings.push(
      `테마팩·융합 출처 스냅샷이 없어 fusionOf를 붙이지 않았다 (wiki-egogiftlist-<날짜>.lua, wiki-themepacks-<날짜>.json, ` +
      `${src.localize.replace(/^localize-/, 'themepacks-en-')} 중 빠진 것이 있음). npm run data:fetch로 받는다.`,
    );
  }
  const result = buildGiftData({ wiki, names: extract.gifts, icons: iconSnap.icons, sources, ...(provenance ? { provenance } : {}) });
  return { ...result, warnings };
}

/** 결합 결과 요약을 사람이 읽을 줄로 만든다. */
export function formatReport(r: BuildResult & { warnings: string[] }, wikiCount: number): string[] {
  const lines: string[] = r.warnings.map((w) => `경고: ${w}`);
  lines.push(`위키 ${wikiCount}개 중 결합 ${r.data.gifts.length}개, 실패 ${r.failures.length}개`);
  for (const reason of Object.keys(FAILURE_LABEL) as JoinFailureReason[]) {
    const list = r.failures.filter((f) => f.reason === reason);
    lines.push(`  ${FAILURE_LABEL[reason]}: ${list.length}개`);
    for (const f of list) {
      const cand = f.candidates.length > 0 ? ` → 후보 ${f.candidates.join(', ')}` : '';
      lines.push(`    - ${f.wikiKey} [${f.section}]${cand}`);
    }
  }
  lines.push(`아이콘 없음 (icon: null): ${r.missingIcons.length}개${r.missingIcons.length > 0 ? ` — ${r.missingIcons.join(', ')}` : ''}`);
  if (r.notInIconSnapshot.length > 0) lines.push(`아이콘 스냅샷에 없는 기프트: ${r.notInIconSnapshot.join(', ')}`);
  lines.push(`위키와 결합되지 않은 클라이언트 ID: ${r.unusedClientIds.length}개 (9xxx ${r.unusedClientIds.filter((id) => id >= 9000).length}개)`);
  if (r.provenance) lines.push(...formatProvenance(r.provenance));
  return lines;
}

/** 테마팩·융합 결합 결과를 이유별로 낸다. */
export function formatProvenance(p: ProvenanceReport): string[] {
  const lines: string[] = [];
  lines.push(`위키 기프트 둘 이상에 걸려 출처 결합에서 뺀 이름: ${p.nameCollisions.length}개`);
  for (const c of p.nameCollisions) lines.push(`  - ${c.name} → ${c.wikiKeys.join(', ')}`);
  const t = p.themePacks;
  const linked = t.links.filter((l) => l.nameKo !== undefined);
  lines.push(`테마팩 문서 ${t.links.length}개 중 클라이언트 테마팩과 이음 ${linked.length}개, 못 이음 ${t.links.length - linked.length}개`);
  for (const reason of Object.keys(THEMEPACK_FAILURE_LABEL) as ThemePackFailureReason[]) {
    const list = t.links.filter((l) => l.failure === reason);
    lines.push(`  ${THEMEPACK_FAILURE_LABEL[reason]}: ${list.length}개`);
    for (const l of list) lines.push(`    - ${l.title} (name "${l.nameEn}", 고유 기프트 ${l.members.length}개)`);
  }
  lines.push(`  고유 기프트 이름이 위키 기프트 목록에 없음: ${t.unknownMembers.length}개`);
  for (const u of t.unknownMembers) lines.push(`    - ${u.name} [${u.title}]`);
  lines.push(`  고유 기프트가 gifts.json에 없음 (결합 실패): ${t.notJoinedMembers.length}개`);
  for (const u of t.notJoinedMembers) lines.push(`    - ${u.wikiKey} [${u.title}]`);
  const multi = t.membership.filter((m) => m.packs.length > 1).length;
  lines.push(`  테마팩 고유 기프트인 gifts.json 기프트: ${t.membership.length}개 (테마팩 하나 ${t.membership.length - multi}개, 둘 이상 ${multi}개), 전부 themePacks 붙임`);

  const f = p.fusion;
  lines.push(`융합 레시피 ${f.recipes}개 중 fusionOf 붙임 ${f.attached}개, 못 붙임 ${f.failures.length}개`);
  for (const reason of Object.keys(FUSION_FAILURE_LABEL) as FusionFailureReason[]) {
    const list = f.failures.filter((x) => x.reason === reason);
    if (list.length === 0) continue;
    lines.push(`  ${FUSION_FAILURE_LABEL[reason]}: ${list.length}개`);
    for (const x of list) lines.push(`    - ${x.result}: ${x.detail}`);
  }
  return lines;
}

/** data/raw/ → outPath. 결합 실패가 있어도 쓴다 (실패한 기프트는 gifts.json에 없다). */
export function runBuild(rawDir: string, outPath: string, log: (line: string) => void): void {
  const r = buildFromRaw(rawDir);
  writeFileSync(outPath, serializeGiftData(r.data));
  log(`저장: ${outPath} (generatedAt ${r.data.generatedAt}, sources ${r.data.sources.join(', ')})`);
  for (const line of formatReport(r, r.data.gifts.length + r.failures.length)) log(line);
}
