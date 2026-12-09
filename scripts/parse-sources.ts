// 테마팩·융합 출처 원본을 파싱한다 (T12). 구조는 docs/DATA.md 6절.
// 파일 입출력과 네트워크 없이 이미 읽은 텍스트만 다룬다. 받기는 fetch-sources.ts, 결합은 build-data.ts.
//
// - 위키 `Module:EgoGiftList/data`: 기프트별 획득 경로(`event`). 융합 레시피는 `'''Fuse E.G.O Gifts:''' <br> A, B, and C`
// - 위키 `<이름> Theme Pack` 문서의 `{{ThemePackInfo ... |unique=A; B; C}}`: 테마팩 고유 기프트
import { normalizeKey } from '../src/keys.ts';

// ---- 이름 → wikiKey ----

/** 정규화한 이름 → wikiKey. 위키 기프트의 wikiKey와 nameEn(`(MD)` 없는 이름)을 둘 다 넣는다. */
export type NameIndex = Map<string, string>;

/** 비교용: normalizeKey 뒤 연속 공백을 하나로 */
export function nameKey(s: string): string {
  return normalizeKey(s).replace(/\s+/g, ' ');
}

/** 서로 다른 위키 기프트가 같은 이름으로 걸린 것 */
export interface NameCollision {
  /** 정규화한 이름 (nameKey) */
  name: string;
  /** 걸린 wikiKey (처음 나온 순서) */
  wikiKeys: string[];
}

/**
 * 위키 기프트 목록으로 이름 사전을 만든다.
 * 출처 문서는 `(MD)`를 붙이기도 하고 빼기도 한다 (예: 테마팩 문서의 `Rusted Hilt`, 모듈의 `Rusted Hilt (MD)`).
 * 서로 다른 기프트가 같은 이름으로 걸리면(예: `X`와 `X (MD)`가 둘 다 남음) 그 이름은 사전에서 빼고 collisions로 낸다.
 * 빌드 전체를 멈추지 않고, 그 이름을 쓰는 출처 항목만 결합하지 못한 것으로 보고되게 한다.
 */
export function buildNameIndexReport(gifts: readonly { wikiKey: string; nameEn: string }[]): { index: NameIndex; collisions: NameCollision[] } {
  const owners = new Map<string, string[]>();
  for (const g of gifts) {
    for (const name of [g.wikiKey, g.nameEn]) {
      const k = nameKey(name);
      const list = owners.get(k) ?? [];
      if (!list.includes(g.wikiKey)) list.push(g.wikiKey);
      owners.set(k, list);
    }
  }
  const index: NameIndex = new Map();
  const collisions: NameCollision[] = [];
  for (const [name, wikiKeys] of owners) {
    if (wikiKeys.length === 1) index.set(name, wikiKeys[0]!);
    else collisions.push({ name, wikiKeys });
  }
  collisions.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { index, collisions };
}

/** buildNameIndexReport의 사전만 */
export function buildNameIndex(gifts: readonly { wikiKey: string; nameEn: string }[]): NameIndex {
  return buildNameIndexReport(gifts).index;
}

export function resolveName(index: NameIndex, name: string): string | undefined {
  return index.get(nameKey(name));
}

// ---- Module:EgoGiftList/data ----

export interface GiftListEntry {
  /** 소속 표 이름 (예: `MainGifts`, `ThemedGifts`) */
  list: string;
  /** 모듈에 적힌 기프트 이름 그대로 */
  gift: string;
  /** 획득 경로. 없으면 undefined */
  event?: string;
}

function unescapeLua(s: string): string {
  return s.replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c));
}

const LIST_START_RE = /^p\.(\w+)\s*=\s*\{/;
const STRING = String.raw`"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'`;
const ENTRY_RE = new RegExp(String.raw`^\{\s*gift\s*=\s*(?:${STRING})\s*(?:,\s*event\s*=\s*(?:${STRING})\s*)?,?\s*\},?\s*$`);

/** StoryGifts의 자리표시 줄: `{ header = "...", gifts = {gift = "", event = ""} }`. gift가 전부 빈 문자열일 때만 건너뛴다 */
function isEmptyHeaderRow(s: string): boolean {
  if (!/^\{\s*header\s*=/.test(s)) return false;
  const gifts = [...s.matchAll(/\bgift\s*=\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/g)];
  return gifts.length > 0 && gifts.every((m) => (m[1] ?? m[2]) === '');
}

/**
 * `p.<표> = { { gift = "...", event = "..." }, ... }` 줄을 읽는다.
 * 이름만 나열한 표(`EnchancableGifts`)와 `gift`가 빈 항목은 건너뛴다.
 * 형식을 모르는 항목은 던진다 (조용히 빠지면 다른 획득 경로를 놓쳐 fusionOf가 잘못 붙는다).
 * 예: 필드 순서가 다른 줄, `{`만 있는 줄, `gift =`·`event =`로 시작하는 이어진 줄.
 */
export function parseEgoGiftList(lua: string): GiftListEntry[] {
  const out: GiftListEntry[] = [];
  let list = '';
  for (const line of lua.split(/\r?\n/)) {
    const s = line.trim();
    const start = LIST_START_RE.exec(s);
    if (start) {
      list = start[1]!;
      continue;
    }
    const m = ENTRY_RE.exec(s);
    if (!m) {
      if (isEmptyHeaderRow(s)) continue;
      if (s.startsWith('{') || /\b(?:gift|event)\s*=/.test(s)) throw new Error(`Module:EgoGiftList/data 항목 형식을 모른다: ${s}`);
      continue; // 이름만 나열한 줄, 주석, 닫는 괄호
    }
    const gift = unescapeLua(m[1] ?? m[2] ?? '');
    if (gift === '') continue;
    const ev = m[3] ?? m[4];
    const entry: GiftListEntry = { list, gift };
    if (ev !== undefined) entry.event = unescapeLua(ev);
    out.push(entry);
  }
  return out;
}

const FUSION_PREFIX_RE = /^\s*'''\s*Fuse E\.G\.O Gifts:\s*'''\s*(?:<br\s*\/?>)?\s*/i;

/** event가 융합 레시피면 재료 부분 문자열을, 아니면 undefined */
export function fusionText(event: string | undefined): string | undefined {
  if (event === undefined) return undefined;
  const m = FUSION_PREFIX_RE.exec(event);
  return m ? event.slice(m[0].length).trim() : undefined;
}

/** 재료 사이 구분자: `, and ` / `, ` / ` and ` */
const SEP_RE = /^(?:\s*,\s*and\s+|\s*,\s*|\s+and\s+)/;

export type SegmentResult =
  | { ok: true; members: string[] }
  | { ok: false; reason: 'unparsed' }
  | { ok: false; reason: 'ambiguous'; options: string[][] };

/**
 * 재료 문자열을 위키 기프트 이름으로 나눈다. 이름에 쉼표·`and`가 들어 있을 수 있어
 * (`Once, A Blessing`, `Blood, Sweat, and Tears`) 구분자로 자르지 않고 사전 이름으로 나눌 수 있는 방법을 모두 센다.
 * 정확히 한 가지일 때만 쓴다. 없으면 unparsed, 둘 이상이면 ambiguous.
 */
export function segmentIngredients(text: string, index: NameIndex): SegmentResult {
  const s = nameKey(text);
  const names = [...index.keys()];
  const memo = new Map<number, string[][]>();
  const LIMIT = 2; // 두 가지가 나오면 이미 모호하다

  const from = (i: number): string[][] => {
    const hit = memo.get(i);
    if (hit) return hit;
    const found: string[][] = [];
    for (const n of names) {
      if (!s.startsWith(n, i)) continue;
      const j = i + n.length;
      const key = index.get(n)!;
      if (j === s.length) {
        found.push([key]);
      } else {
        const sep = SEP_RE.exec(s.slice(j));
        if (!sep) continue;
        for (const rest of from(j + sep[0].length)) found.push([key, ...rest]);
      }
    }
    // wikiKey와 nameEn이 같은 기프트를 가리켜 같은 분할이 두 번 나올 수 있다
    const uniq = [...new Map(found.map((f) => [f.join('\u0000'), f])).values()].slice(0, LIMIT);
    memo.set(i, uniq);
    return uniq;
  };

  const all = s === '' ? [] : from(0);
  if (all.length === 0) return { ok: false, reason: 'unparsed' };
  if (all.length > 1) return { ok: false, reason: 'ambiguous', options: all };
  return { ok: true, members: all[0]! };
}

export interface FusionRecipe {
  /** 모듈에 적힌 결과 이름 */
  result: string;
  /** 결과의 wikiKey. 위키 기프트 목록에 없으면 undefined */
  resultKey?: string;
  /** 재료 wikiKey (모듈에 적힌 순서) */
  ingredients: string[];
  /** 재료 원문 */
  text: string;
}

export type FusionParseFailureReason = 'unparsed' | 'ambiguous';

export interface FusionParseFailure {
  result: string;
  text: string;
  reason: FusionParseFailureReason;
  /** ambiguous일 때 가능한 분할 */
  options?: string[][];
}

/** 모듈 항목 중 융합 레시피를 뽑는다. 재료를 사전으로 나누지 못하면 실패 목록에 넣는다. */
export function parseFusionRecipes(entries: readonly GiftListEntry[], index: NameIndex): { recipes: FusionRecipe[]; failures: FusionParseFailure[] } {
  const recipes: FusionRecipe[] = [];
  const failures: FusionParseFailure[] = [];
  for (const e of entries) {
    const text = fusionText(e.event);
    if (text === undefined) continue;
    const seg = segmentIngredients(text, index);
    if (!seg.ok) {
      failures.push(seg.reason === 'ambiguous'
        ? { result: e.gift, text, reason: 'ambiguous', options: seg.options }
        : { result: e.gift, text, reason: 'unparsed' });
      continue;
    }
    const r: FusionRecipe = { result: e.gift, ingredients: seg.members, text };
    const key = resolveName(index, e.gift);
    if (key !== undefined) r.resultKey = key;
    recipes.push(r);
  }
  return { recipes, failures };
}

// ---- 테마팩 문서 ----

/** data/raw/wiki-themepacks-<날짜>.json */
export interface ThemePackSnapshot {
  /** 문서 목록을 얻은 방법 (예: `embeddedin:Template:ThemePackInfo`) */
  listedBy: string;
  fetchedAt: string;
  /** 문서 제목 → `{{ThemePackInfo ...}}` 틀 원문. 틀이 없으면 null */
  pages: Record<string, string | null>;
}

/** 문서 원문에서 `{{ThemePackInfo ... }}` 틀 하나를 괄호 짝을 맞춰 잘라 낸다. 없으면 undefined */
export function extractThemePackInfo(wikitext: string): string | undefined {
  const start = wikitext.search(/\{\{\s*ThemePackInfo\b/);
  if (start < 0) return undefined;
  let depth = 0;
  for (let i = start; i < wikitext.length - 1; i++) {
    const two = wikitext.slice(i, i + 2);
    if (two === '{{') {
      depth++;
      i++;
    } else if (two === '}}') {
      depth--;
      i++;
      if (depth === 0) return wikitext.slice(start, i + 1);
    }
  }
  return undefined;
}

export interface ThemePackPage {
  title: string;
  /** 틀의 `name` (앞뒤 공백 제거). 클라이언트 EN 테마팩 이름과 잇는 키 */
  name: string;
  /** 틀의 `unique`를 `;`로 나눈 이름 (위키 표기 그대로) */
  unique: string[];
}

/** 틀 원문에서 `|name=`, `|unique=` 값을 읽는다. 값은 줄 끝까지다. */
export function parseThemePackInfo(title: string, block: string): ThemePackPage {
  const field = (f: string): string | undefined => {
    const m = new RegExp(String.raw`(?:^|\n)\s*\|\s*${f}\s*=([^\n]*)`).exec(block);
    return m ? m[1]! : undefined;
  };
  const name = field('name')?.trim();
  if (!name) throw new Error(`테마팩 문서 "${title}"에 name이 없다`);
  const unique = (field('unique') ?? '').split(';').map((s) => s.trim()).filter((s) => s !== '');
  return { title, name, unique };
}

/** 스냅샷의 문서 중 틀이 있는 것만 제목순으로 읽는다. 틀이 없는 문서 제목은 따로 낸다. */
export function parseThemePackSnapshot(snap: ThemePackSnapshot): { pages: ThemePackPage[]; noInfobox: string[] } {
  const pages: ThemePackPage[] = [];
  const noInfobox: string[] = [];
  for (const title of Object.keys(snap.pages).sort()) {
    const block = snap.pages[title];
    if (block === null || block === undefined) noInfobox.push(title);
    else pages.push(parseThemePackInfo(title, block));
  }
  return { pages, noInfobox };
}

export interface ResolvedThemePack {
  title: string;
  name: string;
  /** 고유 기프트 wikiKey (문서 순서) */
  members: string[];
}

/** 테마팩 고유 기프트 이름을 wikiKey로 바꾼다. 사전에 없는 이름은 따로 낸다. */
export function resolveThemePacks(pages: readonly ThemePackPage[], index: NameIndex): {
  packs: ResolvedThemePack[];
  unknown: { title: string; name: string }[];
} {
  const packs: ResolvedThemePack[] = [];
  const unknown: { title: string; name: string }[] = [];
  for (const p of pages) {
    const members: string[] = [];
    for (const n of p.unique) {
      const key = resolveName(index, n);
      if (key === undefined) unknown.push({ title: p.title, name: n });
      else if (!members.includes(key)) members.push(key);
    }
    packs.push({ title: p.title, name: p.name, members });
  }
  return { packs, unknown };
}

/** wikiKey → 그 기프트를 고유 기프트로 둔 테마팩 문서 제목들 */
export function packsByMember(packs: readonly ResolvedThemePack[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const p of packs) {
    for (const m of p.members) {
      const list = out.get(m) ?? [];
      list.push(p.title);
      out.set(m, list);
    }
  }
  return out;
}
