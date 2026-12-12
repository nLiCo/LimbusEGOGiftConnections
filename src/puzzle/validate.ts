// 퍼즐 검증기 (T5). 규칙은 docs/PUZZLE_DESIGN.md "검증기가 강제하는 규칙"과 "규칙의 정확한 뜻".
// 브라우저에서 불러와도 되도록 Node 전용 API를 쓰지 않는다.
import { normalizeKey } from '../keys.ts';
import type { Condition, Gift, GiftSnapshot, Keyword, Puzzle, Tier } from '../types.ts';

export interface Issue {
  rule: number; // 1~7
  message: string;
}

export interface ValidationResult {
  /** 오류가 하나도 없음 (규칙 7 포함) */
  ok: boolean;
  /** 규칙 1~6에 걸린 오류가 없음. --stamp가 이것만 본다. */
  rules1to6Ok: boolean;
  errors: Issue[];
  warnings: string[];
  /** 묶음 순서대로 풀어낸 기프트 16개. 규칙 1이 실패하면 null. */
  resolved: Gift[][] | null;
}

const TIER_ORDER: Partial<Record<Tier, number>> = { I: 1, II: 2, III: 3, IV: 4, V: 5 }; // EX는 일부러 뺀다
const CONDITION_KEYS = ['keyword', 'notKeyword', 'tier', 'tierMin', 'tierMax', 'nameHas', 'themePack', 'fusionOnly', 'members'];
const KEYWORDS = ['burn', 'bleed', 'tremor', 'rupture', 'sinking', 'poise', 'charge', 'slash', 'pierce', 'blunt', 'none'] as const satisfies readonly Keyword[];
const TIERS = ['I', 'II', 'III', 'IV', 'V', 'EX'] as const satisfies readonly Tier[];
const SLOTS = 4;
const PER_SLOT = 4;

/** 조건 하나. 적힌 키는 모두 만족해야 한다(AND). */
export function matchesCondition(gift: Gift, cond: Condition): boolean {
  if (cond.keyword !== undefined && gift.keyword !== cond.keyword) return false;
  if (cond.notKeyword !== undefined && gift.keyword === cond.notKeyword) return false;
  if (cond.tier !== undefined && gift.tier !== cond.tier) return false;
  if (cond.tierMin !== undefined || cond.tierMax !== undefined) {
    const t = TIER_ORDER[gift.tier]; // EX는 undefined → 어느 쪽도 만족하지 않는다
    if (t === undefined) return false;
    if (cond.tierMin !== undefined && t < (TIER_ORDER[cond.tierMin] ?? Infinity)) return false;
    if (cond.tierMax !== undefined && t > (TIER_ORDER[cond.tierMax] ?? -Infinity)) return false;
  }
  if (cond.nameHas !== undefined && !gift.nameKo.includes(cond.nameHas)) return false;
  // 한 기프트가 테마팩 여럿에 속할 수 있다. 그중 하나라도 같으면 만족 (D-025). 클라이언트 이름의 앞뒤 공백은 무시 (D-016)
  if (cond.themePack !== undefined && !(gift.themePacks ?? []).some((p) => p.trim() === cond.themePack!.trim())) return false;
  if (cond.fusionOnly !== undefined && (gift.fusionOf !== undefined && gift.fusionOf.length > 0) !== cond.fusionOnly) return false;
  if (cond.members !== undefined && !cond.members.some((m) => normalizeKey(m) === normalizeKey(gift.wikiKey))) return false;
  return true;
}

/**
 * 기프트 16개를 네 자리에 4개씩 나누는 방법의 수.
 * masks[i]의 비트 s가 켜져 있으면 i번째 기프트가 s번 자리에 들어갈 수 있다.
 * 자리별 개수를 상태로 하는 DP라 정확한 값을 세고, 가능한 수가 많아도 느려지지 않는다.
 */
export function countPartitions(masks: number[]): number {
  const encode = (c: number[]): number => c.reduce((acc, n) => acc * (PER_SLOT + 1) + n, 0);
  const decode = (code: number): number[] => {
    const c: number[] = [];
    for (let s = 0; s < SLOTS; s++) {
      c.unshift(code % (PER_SLOT + 1));
      code = Math.floor(code / (PER_SLOT + 1));
    }
    return c;
  };
  let states = new Map<number, number>([[0, 1]]);
  for (const mask of masks) {
    const next = new Map<number, number>();
    for (const [code, ways] of states) {
      const counts = decode(code);
      for (let s = 0; s < SLOTS; s++) {
        if (!(mask & (1 << s)) || counts[s]! >= PER_SLOT) continue;
        counts[s]!++;
        const k = encode(counts);
        next.set(k, (next.get(k) ?? 0) + ways);
        counts[s]!--;
      }
    }
    states = next;
  }
  return states.get(encode(Array<number>(SLOTS).fill(PER_SLOT))) ?? 0;
}

/** 스냅샷 값 (D-010). 키는 데이터의 wikiKey 그대로. */
export function makeSnapshot(gifts: Gift[]): Record<string, GiftSnapshot> {
  const out: Record<string, GiftSnapshot> = {};
  for (const g of gifts) out[g.wikiKey] = { tier: g.tier, keyword: g.keyword, nameKo: g.nameKo };
  return out;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** 조건 값의 타입과 허용 목록을 본다. 오타가 "아무것도 안 맞음"으로 숨지 않게 한다. */
function conditionValueProblems(cond: Record<string, unknown>): string[] {
  const out: string[] = [];
  const oneOf = (field: string, allowed: readonly string[]): void => {
    const v = cond[field];
    if (v !== undefined && !(typeof v === 'string' && allowed.includes(v))) out.push(`${field} 값 ${JSON.stringify(v)}이(가) 허용 목록에 없다 (${allowed.join(', ')}).`);
  };
  oneOf('keyword', KEYWORDS);
  oneOf('notKeyword', KEYWORDS);
  oneOf('tier', TIERS);
  oneOf('tierMin', TIERS.filter((t) => t !== 'EX')); // EX는 대소 비교에 쓸 수 없다
  oneOf('tierMax', TIERS.filter((t) => t !== 'EX'));
  for (const f of ['nameHas', 'themePack']) {
    // themePack은 앞뒤 공백을 무시하고 비교하므로 공백만 있는 값도 빈 값이다
    if (cond[f] !== undefined && (typeof cond[f] !== 'string' || cond[f].trim() === '')) out.push(`${f} 값이 비어 있지 않은 문자열이어야 한다.`);
  }
  if (cond.fusionOnly !== undefined && typeof cond.fusionOnly !== 'boolean') out.push('fusionOnly 값이 true/false여야 한다.');
  if (Array.isArray(cond.members) && cond.members.length === 0) out.push('members가 비어 있다.');
  return out;
}

/** 손으로 쓴 JSON의 모양을 먼저 본다. 이게 통과해야 나머지 규칙이 예외 없이 돈다. */
function shapeProblems(puzzle: unknown): string[] {
  if (!isObject(puzzle)) return ['퍼즐이 객체가 아니다.'];
  const groups = puzzle.groups;
  if (!Array.isArray(groups)) return ['groups가 배열이 아니다.'];
  const out: string[] = [];
  groups.forEach((g: unknown, gi) => {
    if (!isObject(g)) return void out.push(`묶음 ${gi}이(가) 객체가 아니다.`);
    if (![0, 1, 2, 3].includes(g.level as number)) out.push(`묶음 ${gi}의 level이 0·1·2·3 중 하나가 아니다.`);
    if (!isStringArray(g.members)) out.push(`묶음 ${gi}의 members가 문자열 배열이 아니다.`);
    if (!isObject(g.predicate)) return void out.push(`묶음 ${gi}의 predicate가 객체가 아니다.`);
    for (const which of ['strict', 'loose']) {
      const cond = g.predicate[which];
      if (cond === undefined && which === 'loose') continue;
      if (!isObject(cond)) out.push(`묶음 ${gi}의 predicate.${which}가 객체가 아니다.`);
      else {
        if (cond.members !== undefined && !isStringArray(cond.members)) out.push(`묶음 ${gi}의 predicate.${which}.members가 문자열 배열이 아니다.`);
        for (const m of conditionValueProblems(cond)) out.push(`묶음 ${gi}의 predicate.${which}: ${m}`);
      }
    }
  });
  const snap = puzzle.snapshot;
  if (snap !== undefined) {
    if (!isObject(snap)) out.push('snapshot이 객체가 아니다.');
    else for (const [k, v] of Object.entries(snap)) if (!isObject(v)) out.push(`snapshot의 '${k}' 값이 객체가 아니다.`);
  }
  return out;
}

const label = (g: Gift): string => `${g.wikiKey}(${g.nameKo})`;

// ── 판 검사 (경고 A·B, D-040). puzzles:draft 판 보고서 2절·6절도 이 함수들을 쓴다 ──

/** 판 검사에 쓰는 묶음 모양. 검증기는 퍼즐에서, 판 보고서는 판 파일에서 만든다. */
export interface GroupView {
  level: number;
  strict: Condition;
  /** members 순서 그대로. 처음 두 장이 힌트 (D-014) */
  gifts: Gift[];
}

/** 묶음 i가 묶음 j보다 먼저 힌트로 나오는가. level이 같으면 배열 순서 (D-017) */
export function hintBefore(groups: readonly { level: number }[], i: number, j: number): boolean {
  return groups[i]!.level < groups[j]!.level || (groups[i]!.level === groups[j]!.level && i < j);
}

export interface ExactFour {
  value: string;
  set: Gift[];
  /** 그 넷과 같은 묶음 인덱스. 없으면 -1 (규칙 4 실패) */
  group: number;
  /** 그 묶음의 strict가 이 값 자체(keyword·tier)인가 */
  labelIsValue: boolean;
}

/**
 * 판 카드에서 티어 또는 키워드 값별로 정확히 4장인 값. 무키워드(none)도 한 값으로 센다 (규칙 4와 같다).
 * 순서는 카드 순서대로 값이 처음 나온 순서다.
 */
export function exactFourValues(cards: Gift[], groups: GroupView[] | null, field: 'tier' | 'keyword'): ExactFour[] {
  const by = new Map<string, Gift[]>();
  for (const g of cards) by.set(g[field], [...(by.get(g[field]) ?? []), g]);
  return [...by]
    .filter(([, set]) => set.length === PER_SLOT)
    .map(([value, set]) => {
      const group = groups ? groups.findIndex((grp) => set.every((x) => grp.gifts.includes(x))) : -1;
      const strict = group >= 0 ? groups![group]!.strict : undefined;
      const labelIsValue = strict !== undefined && (field === 'keyword' ? strict.keyword === value : strict.tier === value);
      return { value, set, group, labelIsValue };
    });
}

export interface HintFusion {
  /** 힌트 카드의 묶음 */
  group: number;
  card: Gift;
  /** 재료 카드와 그 묶음 (판 위 다른 묶음) */
  material: Gift;
  materialGroup: number;
  /** 재료 묶음이 힌트 묶음보다 늦게 힌트로 나온다 = 힌트 때 아직 안 풀려 있을 수 있다 */
  materialLater: boolean;
}

/** 각 묶음 처음 두 장 중, 판 위 다른 묶음 카드를 재료(fusionOf)로 하나라도 쓴 융합. 재료 하나마다 한 줄 */
export function hintFusions(groups: GroupView[]): HintFusion[] {
  const out: HintFusion[] = [];
  groups.forEach((grp, gi) => {
    for (const card of grp.gifts.slice(0, 2)) {
      groups.forEach((other, oj) => {
        if (oj === gi) return;
        for (const material of other.gifts) {
          if ((card.fusionOf ?? []).includes(material.id)) out.push({ group: gi, card, material, materialGroup: oj, materialLater: hintBefore(groups, gi, oj) });
        }
      });
    }
  });
  return out;
}

export function validatePuzzle(puzzle: Puzzle, gifts: Gift[]): ValidationResult {
  const errors: Issue[] = [];
  const warnings: string[] = [];
  const fail = (rule: number, message: string): void => void errors.push({ rule, message });
  const finish = (resolved: Gift[][] | null): ValidationResult => ({
    ok: errors.length === 0,
    rules1to6Ok: errors.every((e) => e.rule > 6),
    errors,
    warnings,
    resolved,
  });

  // ── 규칙 1: 형식, 기프트 찾기 ──
  const shape = shapeProblems(puzzle);
  if (shape.length > 0) {
    for (const m of shape) fail(1, m);
    return finish(null);
  }
  const byKey = new Map<string, Gift[]>();
  for (const g of gifts) {
    const k = normalizeKey(g.wikiKey);
    byKey.set(k, [...(byKey.get(k) ?? []), g]);
  }
  const groups = puzzle.groups;
  if (!Array.isArray(groups) || groups.length !== SLOTS) {
    fail(1, `묶음이 ${SLOTS}개여야 한다 (지금 ${Array.isArray(groups) ? groups.length : '없음'}개).`);
    return finish(null);
  }
  groups.forEach((g, gi) => {
    if (!Array.isArray(g.members) || g.members.length !== PER_SLOT) {
      fail(1, `묶음 ${gi}(${g.label})의 members가 ${PER_SLOT}개여야 한다.`);
    }
    for (const which of ['strict', 'loose'] as const) {
      const cond = g.predicate?.[which];
      if (which === 'strict' && cond === undefined) fail(1, `묶음 ${gi}(${g.label})에 predicate.strict가 없다.`);
      if (cond === undefined) continue;
      const keys = Object.keys(cond);
      if (keys.length === 0) fail(1, `묶음 ${gi}(${g.label})의 predicate.${which}가 비어 있다.`);
      for (const k of keys) if (!CONDITION_KEYS.includes(k)) fail(1, `묶음 ${gi}(${g.label})의 predicate.${which}에 모르는 키 '${k}'가 있다.`);
      for (const m of cond.members ?? []) {
        const found = byKey.get(normalizeKey(m)) ?? [];
        if (found.length === 0) fail(1, `묶음 ${gi}(${g.label})의 predicate.${which}.members '${m}'을(를) 데이터에서 찾지 못했다.`);
        else if (found.length > 1) fail(1, `묶음 ${gi}(${g.label})의 predicate.${which}.members '${m}'이(가) 둘 이상 걸린다.`);
      }
    }
  });
  if (errors.length > 0) return finish(null);

  const resolved: Gift[][] = [];
  const seen = new Map<Gift, string>();
  groups.forEach((g, gi) => {
    const row: Gift[] = [];
    for (const m of g.members) {
      const found = byKey.get(normalizeKey(m)) ?? [];
      if (found.length === 0) {
        fail(1, `묶음 ${gi}(${g.label})의 '${m}'을(를) 데이터에서 찾지 못했다.`);
      } else if (found.length > 1) {
        fail(1, `묶음 ${gi}(${g.label})의 '${m}'이(가) 둘 이상 걸린다: ${found.map((f) => `${f.id}`).join(', ')}.`);
      } else {
        const gift = found[0]!;
        const prev = seen.get(gift);
        if (prev !== undefined) fail(1, `'${m}'이(가) 중복이다 (${prev}와 묶음 ${gi}).`);
        seen.set(gift, `묶음 ${gi}`);
        row.push(gift);
      }
    }
    resolved.push(row);
  });
  if (errors.length > 0) return finish(null);

  const flat = resolved.flat();
  const slotOf = (i: number): number => Math.floor(i / PER_SLOT);

  // ── 규칙 2·3: 4분할이 정확히 하나이고 의도한 답 ──
  const hasLoose = groups.some((g) => g.predicate.loose !== undefined);
  for (const which of ['strict', 'loose'] as const) {
    if (which === 'loose' && !hasLoose) continue;
    const conds = groups.map((g) => (which === 'loose' ? (g.predicate.loose ?? g.predicate.strict) : g.predicate.strict));
    const masks = flat.map((g) => conds.reduce((m, c, s) => (matchesCondition(g, c) ? m | (1 << s) : m), 0));
    const wrong = flat
      .map((g, i) => ({ g, i }))
      .filter(({ i }) => !(masks[i]! & (1 << slotOf(i))))
      .map(({ g, i }) => `묶음 ${slotOf(i)}(${groups[slotOf(i)]!.label})의 ${label(g)}`);
    const count = countPartitions(masks);
    const name = which === 'strict' ? '엄격' : '느슨';
    const rule = which === 'strict' ? 2 : 3;
    if (wrong.length > 0) {
      fail(rule, `의도한 답이 ${name} 조건을 만족하지 않는다: ${wrong.join(', ')}. (조건으로 가능한 4분할 ${count}개)`);
    } else if (count !== 1) {
      fail(rule, `${name} 조건으로 가능한 4분할이 ${count}개다 (1개여야 한다).`);
    }
  }

  // ── 규칙 4·5·6: 우연한 4개 겹침 ──
  const intended = groups.map((_, s) => new Set(resolved[s]));
  const sameAsGroup = (set: Gift[]): boolean => intended.some((grp) => set.every((g) => grp.has(g)));
  const overlaps = (field: 'tier' | 'keyword' | 'sin'): { value: string; set: Gift[] }[] => {
    const by = new Map<string, Gift[]>();
    for (const g of flat) by.set(g[field], [...(by.get(g[field]) ?? []), g]);
    return [...by].filter(([, set]) => set.length === PER_SLOT && !sameAsGroup(set)).map(([value, set]) => ({ value, set }));
  };
  for (const { value, set } of overlaps('tier')) fail(4, `티어 ${value} 기프트가 정확히 4개다. 의도한 묶음이 아닌 다른 정답이 된다: ${set.map(label).join(', ')}`);
  for (const { value, set } of overlaps('keyword')) fail(4, `키워드 ${value} 기프트가 정확히 4개다. 의도한 묶음이 아닌 다른 정답이 된다: ${set.map(label).join(', ')}`);
  for (const { value, set } of overlaps('sin')) warnings.push(`죄악 속성 ${value} 기프트가 정확히 4개다: ${set.map(label).join(', ')}`);

  // ── 경고 A·B (실패 아님, D-040) ──
  const views: GroupView[] = groups.map((g, s) => ({ level: g.level, strict: g.predicate.strict, gifts: resolved[s]! }));
  const glabel = (s: number): string => `묶음 ${s}(${groups[s]!.label})`;
  for (const field of ['tier', 'keyword'] as const) {
    const name = field === 'tier' ? '티어' : '키워드';
    for (const f of exactFourValues(flat, views, field)) {
      if (f.group < 0 || f.labelIsValue) continue;
      warnings.push(`${name} ${f.value} 기프트가 정확히 4개이고 ${glabel(f.group)}과 같다. 라벨 조건이 이 ${name}가 아니라서 ${name}만으로 묶음이 갈린다: ${f.set.map(label).join(', ')}`);
    }
  }
  for (const h of hintFusions(views)) {
    if (!h.materialLater) continue;
    warnings.push(
      `${glabel(h.group)}의 힌트 카드 ${label(h.card)}은(는) ${glabel(h.materialGroup)}의 ${label(h.material)}을(를) 재료로 만든 융합이다. 그 묶음(level ${groups[h.materialGroup]!.level})이 힌트 때 아직 안 풀려 있을 수 있다`,
    );
  }

  // ── 규칙 7: 스냅샷 (D-010) ──
  if (puzzle.snapshot === undefined) {
    fail(7, '스냅샷이 없다. 규칙 1~6을 통과했으면 --stamp로 찍는다.');
  } else {
    const snap = new Map(Object.entries(puzzle.snapshot).map(([k, v]) => [normalizeKey(k), v]));
    const inPuzzle = new Set(flat.map((g) => normalizeKey(g.wikiKey)));
    for (const g of flat) {
      const s = snap.get(normalizeKey(g.wikiKey));
      if (s === undefined) {
        fail(7, `${label(g)}이(가) 스냅샷에 없다. 다시 찍는다.`);
        continue;
      }
      const diffs = (['tier', 'keyword', 'nameKo'] as const).filter((f) => s[f] !== g[f]).map((f) => `${f} ${s[f]} → ${g[f]}`);
      if (diffs.length > 0) fail(7, `${g.wikiKey}: 스냅샷과 현재 데이터가 다르다 (${diffs.join(', ')}). 라벨이 여전히 참인지 확인하고 다시 찍는다.`);
    }
    for (const k of Object.keys(puzzle.snapshot)) {
      if (!inPuzzle.has(normalizeKey(k))) fail(7, `스냅샷에 퍼즐에 없는 기프트 '${k}'가 있다. 다시 찍는다.`);
    }
  }

  return finish(resolved);
}
