// `npm run puzzles:draft` — 세트 작성 도우미 (T13, D-035). 순서와 점검 목록은 docs/PUZZLE_DESIGN.md "세트 만드는 순서".
// 읽기 전용이다. puzzles/와 src/data/에는 쓰지 않는다. 초안은 표준 출력이나 --out으로 준 새 경로에만 쓴다.
//
//   npm run puzzles:draft -- sets                          기존 세트의 묶음 종류
//   npm run puzzles:draft -- find <글자>                    이름·wikiKey·설명문에서 찾기 (데이터 전체)
//   npm run puzzles:draft -- pack [테마팩]                  테마팩 목록 / 그 테마팩(원판·BokGak)의 고유 기프트와 그걸 재료로 쓰는 융합
//   npm run puzzles:draft -- fusion                        융합으로만 나오는 기프트와 재료
//   npm run puzzles:draft -- tags [ID]                      설명문의 상태 효과 ID 목록 / 그 ID의 기프트를 쓰임별로 (강화판 변화 포함)
//   npm run puzzles:draft -- factions [소속]                설명문의 소속 계열 목록 / 그 소속이 나오는 기프트
//   npm run puzzles:draft -- slots [번호]                   편성 N번 전용 효과 장수 / 그 번호의 기프트 (강화판 변화 포함)
//   npm run puzzles:draft -- board <판.txt|퍼즐.json> [--grep <글자>]... [--draft | --out <새 경로>]
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYWORD_KO } from '../src/game/labels.ts';
import { normalizeKey } from '../src/keys.ts';
import { matchesCondition, validatePuzzle } from '../src/puzzle/validate.ts';
import type { Condition, Gift, GiftData, Keyword, Puzzle } from '../src/types.ts';
import { descSlots, effectBoardLines, factionsReport, latestWikiPath, parseWikiVariants, slotsReport, tagsReport, type WikiIndex } from './puzzles-draft-effects.ts';

// ── 판 파일 읽기 ──

const stripBom = (s: string): string => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);

export interface PlanBlock {
  label: string;
  names: string[];
}
export interface Plan {
  title?: string;
  id?: string;
  no?: number;
  blocks: PlanBlock[];
}

/**
 * 판 파일(텍스트). 한 줄에 기프트 하나(한국어 이름이나 wikiKey). `# 라벨` 줄이 묶음을 연다.
 * 라벨 없이 빈 줄로만 나눠도 된다. 첫 묶음 앞에 `제목: …`, `id: …`, `no: …`를 둘 수 있다. `//`로 시작하는 줄은 주석.
 * 묶음 4개 × 4장이면 순서대로 level 0·1·2·3으로 본다. 아니면 묶음 없는 후보 목록으로 본다.
 */
export function parsePlan(text: string): Plan {
  const plan: Plan = { blocks: [] };
  let cur: PlanBlock | null = null;
  for (const raw of stripBom(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('//')) continue;
    if (line === '') {
      if (cur && cur.names.length > 0) cur = null;
      continue;
    }
    const meta = /^(제목|id|no)\s*:\s*(.+)$/.exec(line);
    if (meta && plan.blocks.length === 0) {
      const v = meta[2]!.trim();
      if (meta[1] === '제목') plan.title = v;
      else if (meta[1] === 'id') plan.id = v;
      else if (/^\d+$/.test(v)) plan.no = Number(v);
      continue;
    }
    if (line.startsWith('#')) {
      cur = { label: line.slice(1).trim(), names: [] };
      plan.blocks.push(cur);
      continue;
    }
    if (!cur) {
      cur = { label: '', names: [] };
      plan.blocks.push(cur);
    }
    cur.names.push(line);
  }
  plan.blocks = plan.blocks.filter((b) => b.names.length > 0);
  return plan;
}

const squash = (s: string): string => s.replace(/\s+/g, ' ').trim();

export interface Resolution {
  query: string;
  gift?: Gift;
  problem?: string;
  candidates: Gift[];
}

/** wikiKey(D-008 정규화) → 한국어 이름 → 영어 이름 순으로 찾는다. 둘 이상 걸리면 고르지 않는다. */
export function resolveName(query: string, gifts: Gift[]): Resolution {
  const q = squash(query);
  const nk = normalizeKey(q);
  const tries: ((g: Gift) => boolean)[] = [
    (g) => normalizeKey(g.wikiKey) === nk,
    (g) => squash(g.nameKo) === q,
    (g) => normalizeKey(g.nameEn) === nk,
  ];
  for (const t of tries) {
    const hit = gifts.filter(t);
    if (hit.length === 1) return { query, gift: hit[0], candidates: [] };
    if (hit.length > 1) return { query, problem: '둘 이상 걸린다', candidates: hit };
  }
  const low = nk.replace(/'/g, '');
  const candidates = gifts.filter((g) => g.nameKo.includes(q) || normalizeKey(g.wikiKey).replace(/'/g, '').includes(low)).slice(0, 8);
  return { query, problem: '찾지 못했다', candidates };
}

// ── 판 ──

export interface BoardGroup {
  label: string;
  level: number;
  note: string;
  gifts: Gift[];
  strict: Condition;
  loose?: Condition;
}
export interface Board {
  title?: string;
  id?: string;
  no?: number;
  cards: Gift[];
  /** 4묶음 × 4장일 때만. 없으면 묶음 없는 후보 목록 */
  groups: BoardGroup[] | null;
  /** 퍼즐 JSON에서 읽었으면 true (판정 조건이 사람이 쓴 것) */
  fromPuzzle: boolean;
}

const isBokGak = (pack: string): boolean => /\sBokGak$/.test(pack.trim());
/** 원판 이름. "육참골단 BokGak" → "육참골단" */
export const packFamily = (pack: string): string => pack.trim().replace(/\s+BokGak$/, '');
const isFusion = (g: Gift): boolean => (g.fusionOf?.length ?? 0) > 0;
const kwKo = (k: Keyword): string => KEYWORD_KO[k];
const short = (g: Gift): string => `${g.nameKo}(${g.tier}·${kwKo(g.keyword)})`;

/** 네 장이 모두 속한 원판 테마팩 (BokGak 제외) */
export function commonPacks(gifts: Gift[]): string[] {
  if (gifts.length === 0) return [];
  const first = (gifts[0]!.themePacks ?? []).map((p) => p.trim()).filter((p) => !isBokGak(p));
  return first.filter((p) => gifts.every((g) => (g.themePacks ?? []).some((q) => q.trim() === p)));
}

/**
 * 라벨과 네 장으로 엄격 조건을 짐작한다. 초안의 출발점일 뿐이고 사람이 고친다.
 * '테마팩' + 공통 원판 → themePack, '융합' + 넷 다 융합 → fusionOnly, 키워드 이름(부정 없이) + 넷 다 그 키워드 → keyword,
 * 따옴표 안 글자가 네 이름에 다 있으면 nameHas, '○○은 아님' + 넷 다 그 키워드가 아니면 notKeyword. 나머지는 members.
 */
export function guessCondition(label: string, gifts: Gift[]): Condition {
  const packs = commonPacks(gifts);
  if (label.includes('테마팩') && packs.length > 0) return { themePack: packs.find((p) => label.includes(p)) ?? packs[0]! };
  if (label.includes('융합') && gifts.every(isFusion)) return { fusionOnly: true };
  const negative = /아님|아닌|아니/.test(label);
  let pos: Keyword | undefined;
  let neg: Keyword | undefined;
  for (const k of Object.keys(KEYWORD_KO) as Keyword[]) {
    if (k === 'none' || !label.includes(KEYWORD_KO[k])) continue;
    if (negative && gifts.every((g) => g.keyword !== k)) neg = k;
    else if (!negative && gifts.every((g) => g.keyword === k)) pos = k;
  }
  const quoted = /['‘’"“”]([^'‘’"“”]+)['‘’"“”]/.exec(label)?.[1];
  const nameHas = quoted !== undefined && gifts.every((g) => g.nameKo.includes(quoted)) ? quoted : undefined;
  const cond: Condition = {};
  if (nameHas !== undefined) cond.nameHas = nameHas;
  if (pos !== undefined) cond.keyword = pos;
  if (neg !== undefined) cond.notKeyword = neg;
  if (nameHas === undefined && pos === undefined) cond.members = gifts.map((g) => g.wikiKey);
  return cond;
}

export interface BoardResult {
  board?: Board;
  errors: string[];
}

export function boardFromPlan(plan: Plan, gifts: Gift[]): BoardResult {
  const errors: string[] = [];
  const blocks = plan.blocks.map((b) => ({ label: b.label, res: b.names.map((n) => resolveName(n, gifts)) }));
  for (const r of blocks.flatMap((b) => b.res)) {
    if (r.gift) continue;
    const cands = r.candidates.map((c) => `${c.nameKo} = ${c.wikiKey}`).join(' / ');
    errors.push(`'${r.query}': ${r.problem}${cands ? `. 후보: ${cands}` : ''}`);
  }
  if (errors.length > 0) return { errors };
  const cards = blocks.flatMap((b) => b.res.map((r) => r.gift!));
  const seen = new Set<Gift>();
  for (const g of cards) {
    if (seen.has(g)) errors.push(`두 번 나온다: ${g.nameKo}(${g.wikiKey})`);
    seen.add(g);
  }
  if (errors.length > 0) return { errors };
  const grouped = blocks.length === 4 && blocks.every((b) => b.res.length === 4);
  const groups = grouped
    ? blocks.map((b, i) => {
        const gs = b.res.map((r) => r.gift!);
        return { label: b.label || `묶음 ${i}`, level: i, note: '', gifts: gs, strict: guessCondition(b.label, gs) };
      })
    : null;
  return { board: { title: plan.title, id: plan.id, no: plan.no, cards, groups, fromPuzzle: false }, errors: [] };
}

export function boardFromPuzzle(puzzle: Puzzle, gifts: Gift[]): BoardResult {
  const errors: string[] = [];
  const groups: BoardGroup[] = (puzzle.groups ?? []).map((g, gi) => ({
    label: g.label,
    level: g.level,
    note: g.note ?? '',
    strict: g.predicate?.strict ?? {},
    loose: g.predicate?.loose,
    gifts: (g.members ?? []).flatMap((m) => {
      const hit = gifts.filter((x) => normalizeKey(x.wikiKey) === normalizeKey(m));
      if (hit.length !== 1) errors.push(`묶음 ${gi}의 '${m}': ${hit.length === 0 ? '찾지 못했다' : '둘 이상 걸린다'}`);
      return hit.length === 1 ? [hit[0]!] : [];
    }),
  }));
  if (groups.length !== 4 || groups.some((g) => g.gifts.length !== 4)) errors.push('4묶음 × 4장이 아니다.');
  if (errors.length > 0) return { errors };
  return {
    board: { title: puzzle.title, id: puzzle.id, no: puzzle.no, cards: groups.flatMap((g) => g.gifts), groups, fromPuzzle: true },
    errors: [],
  };
}

// ── 묶음 종류 (세트끼리 겹침) ──

export const KINDS = ['출처·테마팩', '출처·융합', '키워드+이름 함정', '키워드', '이름 패턴', '티어', '사람 판단(효과·뜻)'] as const;
export type Kind = (typeof KINDS)[number];

/** 엄격 조건으로 묶음 종류를 정한다. members만 있으면 효과인지 이름 뜻인지는 라벨을 보고 사람이 가른다. */
export function conditionKind(c: Condition): Kind {
  if (c.themePack !== undefined) return '출처·테마팩';
  if (c.fusionOnly === true) return '출처·융합';
  const kw = c.keyword !== undefined || c.notKeyword !== undefined;
  if (kw && (c.nameHas !== undefined || c.members !== undefined)) return '키워드+이름 함정';
  if (kw) return '키워드';
  if (c.nameHas !== undefined) return '이름 패턴';
  if (c.tier !== undefined || c.tierMin !== undefined || c.tierMax !== undefined) return '티어';
  return '사람 판단(효과·뜻)';
}

/** 같은 종류 안에서 같은 대상인지 볼 값 (테마팩 이름, 키워드, 이름 글자) */
export function conditionSubject(c: Condition): string | undefined {
  if (c.themePack !== undefined) return packFamily(c.themePack);
  if (c.nameHas !== undefined) return `이름 '${c.nameHas}'`;
  if (c.keyword !== undefined) return `키워드 ${c.keyword}`;
  if (c.notKeyword !== undefined) return `키워드 아님 ${c.notKeyword}`;
  return undefined;
}

export interface ExistingGroup {
  setNo: number;
  setId: string;
  label: string;
  kind: Kind;
  subject?: string;
  keys: string[]; // normalizeKey(wikiKey)
}

export function existingGroups(puzzles: Puzzle[]): ExistingGroup[] {
  return puzzles.flatMap((p) =>
    p.groups.map((g) => ({
      setNo: p.no,
      setId: p.id,
      label: g.label,
      kind: conditionKind(g.predicate.strict),
      subject: conditionSubject(g.predicate.strict),
      keys: g.members.map(normalizeKey),
    })),
  );
}

export function setsReport(puzzles: Puzzle[]): string[] {
  const out: string[] = ['기존 세트의 묶음 종류 (엄격 조건 기준, level 순)'];
  const sorted = [...puzzles].sort((a, b) => a.no - b.no);
  for (const p of sorted) {
    out.push(`  세트 ${p.no} ${p.title}`);
    for (const g of [...p.groups].sort((a, b) => a.level - b.level)) {
      const s = conditionSubject(g.predicate.strict);
      out.push(`    ${g.level} [${conditionKind(g.predicate.strict)}${s ? `: ${s}` : ''}] ${g.label}`);
    }
  }
  out.push('첫 두 줄(level 0·1)의 종류 — 같은 틀이 반복되는지 본다 (D-037)');
  for (const p of sorted) {
    const first = [...p.groups].sort((a, b) => a.level - b.level).slice(0, 2);
    out.push(`  세트 ${p.no}: ${first.map((g) => `${g.level} ${conditionKind(g.predicate.strict)} '${g.label}'`).join(' / ')}`);
  }
  out.push('종류별로 쓴 세트');
  for (const k of KINDS) {
    const nos = sorted.filter((p) => p.groups.some((g) => conditionKind(g.predicate.strict) === k)).map((p) => p.no);
    if (nos.length > 0) out.push(`  ${k}: 세트 ${nos.join('·')}`);
  }
  return out;
}

// ── 판 보고서 ──

export function snippet(text: string, term: string, width = 28): string {
  const flat = text.replace(/\s+/g, ' ');
  const i = flat.indexOf(term);
  if (i < 0) return '';
  const s = Math.max(0, i - width);
  const e = Math.min(flat.length, i + term.length + width);
  return `${s > 0 ? '…' : ''}${flat.slice(s, e)}${e < flat.length ? '…' : ''}`;
}

interface Ctx {
  board: Board;
  byId: Map<number, Gift>;
  groupOf: Map<number, number>; // Gift.id → 묶음 인덱스
  usesAsMaterial: Map<number, Gift[]>; // 재료 id → 그걸 재료로 쓰는 융합 결과 (데이터 전체)
}

function makeCtx(board: Board, gifts: Gift[]): Ctx {
  const byId = new Map(gifts.map((g) => [g.id, g]));
  const groupOf = new Map<number, number>();
  board.groups?.forEach((g, gi) => g.gifts.forEach((x) => groupOf.set(x.id, gi)));
  const usesAsMaterial = new Map<number, Gift[]>();
  for (const g of gifts) for (const m of g.fusionOf ?? []) usesAsMaterial.set(m, [...(usesAsMaterial.get(m) ?? []), g]);
  return { board, byId, groupOf, usesAsMaterial };
}

const where = (ctx: Ctx, g: Gift): string => {
  const gi = ctx.groupOf.get(g.id);
  if (gi !== undefined) return `묶음 ${gi}`;
  return ctx.board.cards.some((c) => c.id === g.id) ? '판' : '';
};
const mark = (ctx: Ctx, g: Gift): string => {
  const w = where(ctx, g);
  return w ? `${g.nameKo}[${w}]` : g.nameKo;
};

function tableLines(ctx: Ctx): string[] {
  const out = ['== 1. 카드 표 (묶음 | 이름 | wikiKey | 티어 | 키워드 | 죄악 | 테마팩 | 융합) =='];
  for (const g of ctx.board.cards) {
    const gi = ctx.groupOf.get(g.id);
    const packs = (g.themePacks ?? []).join(', ') || '-';
    const parts: string[] = [];
    if (isFusion(g)) parts.push(`융합 결과 = ${(g.fusionOf ?? []).map((id) => { const m = ctx.byId.get(id); return m ? mark(ctx, m) : `#${id}`; }).join(' + ')}`);
    const results = ctx.usesAsMaterial.get(g.id) ?? [];
    if (results.length > 0) parts.push(`재료로 → ${results.map((r) => mark(ctx, r)).join(', ')}`);
    out.push(`  ${gi ?? '-'} | ${g.nameKo} | ${g.wikiKey} | ${g.tier} | ${kwKo(g.keyword)} | ${g.sin} | ${packs} | ${parts.join(' / ') || '-'}`);
  }
  return out;
}

function countLines(ctx: Ctx): string[] {
  const out = ['== 2. 값별 개수 (★ = 정확히 4장) =='];
  const groups = ctx.board.groups;
  for (const field of ['tier', 'keyword', 'sin'] as const) {
    const by = new Map<string, Gift[]>();
    for (const g of ctx.board.cards) by.set(g[field], [...(by.get(g[field]) ?? []), g]);
    const name = field === 'tier' ? '티어' : field === 'keyword' ? '키워드' : '죄악';
    const shown = [...by].sort((a, b) => b[1].length - a[1].length).map(([v, s]) => `${field === 'keyword' ? kwKo(v as Keyword) : v} ${s.length}${s.length === 4 ? '★' : ''}`);
    out.push(`  ${name}: ${shown.join(' · ')}`);
    for (const [v, set] of by) {
      if (set.length !== 4) continue;
      const shownV = field === 'keyword' ? kwKo(v as Keyword) : v;
      const gi = groups ? groups.findIndex((grp) => set.every((x) => grp.gifts.includes(x))) : -1;
      const names = set.map((x) => x.nameKo).join(', ');
      if (field === 'sin') {
        out.push(`    경고(D-005, 실패 아님): 죄악 ${shownV} 4장 — ${names}`);
      } else if (!groups) {
        out.push(`    주의: ${name} ${shownV} 4장 — ${names}. 이 넷이 한 묶음이 아니면 규칙 4 실패, 한 묶음이면 그 값만으로 묶음이 갈린다`);
      } else if (gi < 0) {
        out.push(`    실패(규칙 4): ${name} ${shownV} 4장이 다른 정답이 된다 — ${names}`);
      } else {
        const strict = groups[gi]!.strict;
        const expected = (field === 'keyword' && strict.keyword === v) || (field === 'tier' && strict.tier === v);
        out.push(
          expected
            ? `    괜찮음: ${name} ${shownV} 4장 = 묶음 ${gi}(${groups[gi]!.label}), 라벨 기준과 같다`
            : `    주의: ${name} ${shownV} 4장 = 묶음 ${gi}(${groups[gi]!.label}). 검증기는 통과하지만 ${name}만으로 이 묶음이 갈린다. 다른 묶음에 같은 ${name}를 한 장 넣거나 이 묶음의 한 장을 바꾼다`,
        );
      }
    }
  }
  return out;
}

interface Attr {
  text: string;
  test: (g: Gift) => boolean;
  /** 힌트 두 장 검사에 쓸지 (플레이어가 카드에서 알아볼 만한 것: 출처·이름 글자) */
  visible: boolean;
}

const despace = (s: string): string => s.replace(/\s+/g, '');

/** 네 이름에 모두 있고 라벨에도 쓴 글자 묶음 중 가장 긴 것들 (예: '○○ 기억' → '기억') */
export function labelNameParts(names: string[], label: string): string[] {
  if (names.length === 0) return [];
  const x = despace(names[0]!);
  const ns = names.map(despace);
  const lab = despace(label);
  const found = new Set<string>();
  for (let i = 0; i < x.length; i++) {
    for (let j = i + 1; j <= x.length; j++) {
      const sub = x.slice(i, j);
      if (!ns.every((n) => n.includes(sub))) break;
      if (lab.includes(sub)) found.add(sub);
    }
  }
  return [...found].filter((s) => ![...found].some((t) => t !== s && t.includes(s)));
}

/**
 * 묶음 넷이 공유하는 속성. 라벨에 쓴 이름 글자만 이름 속성으로 본다 (흔한 글자 소음 줄이기).
 * byId(데이터 전체)를 주면 테마팩 묶음에 "그 테마팩 재료로 만든 융합"도 붙인다. 테마팩을 아는 사람에게는 그 테마팩 카드처럼 보인다
 * (세트 4 고위험 작전용 장비, 세트 9 첫 판 이전칠자). 힌트 검사는 따로 (d)로 보므로 visible은 false다.
 */
export function groupAttrs(group: BoardGroup, byId?: Map<number, Gift>): Attr[] {
  const gs = group.gifts;
  const attrs: Attr[] = [];
  for (const p of commonPacks(gs)) {
    attrs.push({ text: `테마팩 ${p}(원판·BokGak 포함)`, test: (g) => (g.themePacks ?? []).some((q) => packFamily(q) === p), visible: true });
    if (byId) {
      const fromPack = (g: Gift): boolean => (g.fusionOf ?? []).some((id) => (byId.get(id)?.themePacks ?? []).some((q) => packFamily(q) === p));
      attrs.push({ text: `${p} 재료로 만든 융합`, test: fromPack, visible: false });
    }
  }
  if (gs.every(isFusion)) attrs.push({ text: '융합으로만 나옴', test: isFusion, visible: true });
  if (gs.every((g) => g.keyword === gs[0]!.keyword)) {
    const k = gs[0]!.keyword;
    attrs.push({ text: `키워드 ${kwKo(k)}`, test: (g) => g.keyword === k, visible: false });
  }
  if (gs.every((g) => g.tier === gs[0]!.tier)) {
    const t = gs[0]!.tier;
    attrs.push({ text: `티어 ${t}`, test: (g) => g.tier === t, visible: false });
  }
  for (const part of labelNameParts(gs.map((g) => g.nameKo), group.label)) {
    attrs.push({ text: `이름에 '${part}'`, test: (g) => despace(g.nameKo).includes(part), visible: true });
  }
  return attrs;
}

function attrLines(ctx: Ctx): string[] {
  const groups = ctx.board.groups!;
  const out = ['== 3. 묶음별 공통 속성과 그 속성을 가진 판 위 다른 카드 (함정·loose 후보) =='];
  groups.forEach((grp, gi) => {
    out.push(`  묶음 ${gi} (level ${grp.level}) ${grp.label}`);
    const attrs = groupAttrs(grp, ctx.byId);
    if (attrs.length === 0) out.push('    공통 속성 없음 (효과·뜻 묶음이면 --grep으로 설명문을 대조한다)');
    for (const a of attrs) {
      const others = ctx.board.cards.filter((g) => !grp.gifts.includes(g) && a.test(g));
      out.push(`    ${a.text}: ${others.length === 0 ? '판 위 다른 카드 없음' : `다른 카드 ${others.map((g) => mark(ctx, g)).join(', ')}`}`);
    }
  });
  // 이름 함정은 공통 속성으로 안 보인다 (세트 5의 '할인'·'배터리'·'서보모터'). 묶음이 다른 두 장의 이름 겹침을 모두 낸다
  const pairs: string[] = [];
  groups.forEach((a, ai) =>
    groups.forEach((b, bi) => {
      if (bi <= ai) return;
      for (const x of a.gifts) for (const y of b.gifts) {
        const part = sharedNamePart(x.nameKo, y.nameKo);
        if (part) pairs.push(`    '${part}': ${mark(ctx, x)} · ${mark(ctx, y)}`);
      }
    }),
  );
  out.push(`  묶음이 다른 카드끼리 이름 겹침 (2자 이상): ${pairs.length === 0 ? '없음' : `${pairs.length}쌍. 그럴듯하면 loose에 적는다`}`, ...pairs);
  out.push(...trapDirectionLines(ctx), ...sameCriterionLines(groups));
  return out;
}

const LABEL_STOP = new Set(['기프트', '있는', '효과가', '고유']);

/**
 * 한 세트 안에서 같은 기준으로 나뉜 묶음 쌍 (D-038).
 * A 같은 축에서 값만 다름(편성 4번·6번, 체력·정신력 회복, 두 키워드), B 같은 축의 맞짝(화상·화상 아님)을 잡는다.
 * 조건의 축(키워드·이름 글자·테마팩·티어), 넷 다 편성 전용인지, 라벨이 같은 낱말을 쓰는지로 본다. C(주제만 가까움)는 사람이 가른다.
 */
export function sameCriterionPairs(groups: BoardGroup[]): { a: number; b: number; why: string[] }[] {
  const axes = (c: Condition): string[] => [
    ...(c.keyword !== undefined || c.notKeyword !== undefined ? ['키워드'] : []),
    ...(c.nameHas !== undefined ? ['이름 글자'] : []),
    ...(c.themePack !== undefined ? ['테마팩'] : []),
    ...(c.tier !== undefined || c.tierMin !== undefined || c.tierMax !== undefined ? ['티어'] : []),
  ];
  const words = (label: string): Set<string> => new Set(label.split(/[\s,·'‘’"“”]+/).filter((w) => w.length >= 2 && !LABEL_STOP.has(w)));
  const allSlots = (g: BoardGroup): boolean => g.gifts.every((x) => descSlots(x.descKo).length > 0);
  const out: { a: number; b: number; why: string[] }[] = [];
  groups.forEach((ga, a) =>
    groups.forEach((gb, b) => {
      if (b <= a) return;
      const why: string[] = [];
      const ax = axes(ga.strict).filter((x) => axes(gb.strict).includes(x));
      if (ax.length > 0) why.push(`둘 다 ${ax.join('·')} 조건`);
      if (allSlots(ga) && allSlots(gb)) why.push('둘 다 편성 전용 효과');
      const wb = words(gb.label);
      const shared = [...words(ga.label)].filter((w) => wb.has(w));
      if (shared.length > 0) why.push(`라벨에 같은 낱말 ${shared.map((w) => `'${w}'`).join(', ')}`);
      if (why.length > 0) out.push({ a, b, why });
    }),
  );
  return out;
}

function sameCriterionLines(groups: BoardGroup[]): string[] {
  const pairs = sameCriterionPairs(groups);
  return [
    `  같은 기준 묶음 (D-038, 한 세트에 하나만): ${pairs.length === 0 ? '없음' : `${pairs.length}쌍`}`,
    ...pairs.map(({ a, b, why }) => `    확인: 묶음 ${a}(${groups[a]!.label}) · 묶음 ${b}(${groups[b]!.label}) — ${why.join(', ')}. 같은 축에서 값만 다르거나(A) 맞짝(B)이면 하나를 바꾼다. 주제만 가깝고 효과가 다르면(C) 둔다`),
  ];
}

/**
 * 함정·후보 판정에 쓰는 공통 속성: 출처(테마팩·융합·테마팩 재료 융합)와 라벨에 쓴 이름 글자.
 * 티어·키워드는 뺀다. 키워드가 묶음 규칙이면 strict 조건이 이미 잡고, 규칙이 아닌데 넷이 우연히 같은 키워드면
 * 다른 묶음 카드를 함정으로 보는 것은 과하다 (세트 9: 중지 소속 넷이 모두 타격). 그 경우는 2절 '값만으로 갈림'이 따로 본다.
 */
const trapAttr = (a: Attr): boolean => !a.text.startsWith('티어') && !a.text.startsWith('키워드');

/**
 * 함정 방향 (D-037). level은 실제로 골라내는 난이도(예상 풀이 순서)다.
 * 미끼 묶음의 조건(strict·loose)이나 출처·키워드·라벨 글자 공통 속성에 맞는 다른 묶음 카드를 함정으로 보고,
 * 그 카드의 집 묶음이 미끼 묶음보다 먼저 풀리는지 본다. 집이 나중이면 미끼 묶음을 고르는 데 더 어려운 지식이 든다.
 * 마지막 8장의 두 묶음(풀이 순서 3·4번째) 사이는 함께 풀리므로 방향을 따지지 않는다.
 */
export function trapDirections(groups: BoardGroup[], byId?: Map<number, Gift>): { card: Gift; home: number; bait: number; ok: boolean }[] {
  const out: { card: Gift; home: number; bait: number; ok: boolean }[] = [];
  const order = groups.map((_, i) => i).sort((a, b) => (hintBefore(groups, a, b) ? -1 : 1));
  const lastTwo = new Set(order.slice(2));
  const hintBefore2 = (hi: number, bi: number): boolean => (lastTwo.has(hi) && lastTwo.has(bi)) || hintBefore(groups, hi, bi);
  groups.forEach((b, bi) => {
    // 티어와 무키워드는 함정 근거로 보지 않는다 (카드에 안 보이거나 너무 흔하다)
    const attrs = groupAttrs(b, byId).filter(trapAttr);
    const conds = [b.strict, b.loose ?? b.strict];
    groups.forEach((h, hi) => {
      if (hi === bi) return;
      for (const c of h.gifts) {
        if (conds.some((cd) => matchesCondition(c, cd)) || attrs.some((a) => a.test(c))) out.push({ card: c, home: hi, bait: bi, ok: hintBefore2(hi, bi) });
      }
    });
  });
  return out;
}

function trapDirectionLines(ctx: Ctx): string[] {
  const groups = ctx.board.groups!;
  const traps = trapDirections(groups, ctx.byId);
  const head = `  함정 방향 (D-037, 집이 미끼 묶음보다 먼저 풀려야 한다. 마지막 8장의 두 묶음 사이는 무관): ${traps.length === 0 ? '조건·공통 속성으로 잡힌 함정 없음' : `${traps.length}개`}`;
  const lines = traps.map(({ card, home, bait, ok }) => {
    const text = `${card.nameKo} 집 묶음 ${home}(level ${groups[home]!.level}) → 미끼 묶음 ${bait}(level ${groups[bait]!.level} ${groups[bait]!.label})`;
    return ok
      ? `    괜찮음: ${text}`
      : `    주의: ${text}. 미끼 묶음을 고르려면 더 어려운 집 묶음 지식이 든다. 겉 단서로 집이 보이지 않으면 미끼 묶음의 level을 집보다 높인다`;
  });
  return [head, ...lines];
}

function grepLines(ctx: Ctx, terms: string[]): string[] {
  if (terms.length === 0) return [];
  const out = ['== 4. 설명문 찾기 (판 위 16장의 descKo, D-027) =='];
  const noDesc = ctx.board.cards.filter((g) => !g.descKo);
  if (noDesc.length > 0) out.push(`  설명문 없음(대조 불가): ${noDesc.map((g) => g.nameKo).join(', ')}`);
  for (const t of terms) {
    const hits = ctx.board.cards.filter((g) => g.descKo?.includes(t));
    out.push(`  '${t}': ${hits.length}장`);
    for (const g of hits) out.push(`    ${mark(ctx, g)}: ${snippet(g.descKo!, t)}`);
  }
  return out;
}

/** 테마팩 전용 융합: 재료가 모두 그 테마팩(원판·BokGak) 기프트인 융합 결과가 속하는 테마팩들 (D-039) */
export function exclusiveFusionPacks(g: Gift, byId: Map<number, Gift>): string[] {
  const ids = g.fusionOf ?? [];
  if (ids.length === 0) return [];
  const fams = ids.map((id) => new Set((byId.get(id)?.themePacks ?? []).map(packFamily)));
  return [...fams[0]!].filter((f) => fams.every((x) => x.has(f)));
}

function bokgakLines(ctx: Ctx): string[] {
  const out = ['== 5. BokGak판 전용 기프트·테마팩 전용 융합 (D-028·D-039) =='];
  const used = new Set<string>();
  if (ctx.board.groups) {
    for (const g of ctx.board.groups) {
      for (const p of commonPacks(g.gifts)) used.add(p);
      if (g.strict.themePack !== undefined) used.add(packFamily(g.strict.themePack));
    }
  } else {
    const count = new Map<string, number>();
    for (const g of ctx.board.cards) for (const p of g.themePacks ?? []) if (!isBokGak(p)) count.set(p.trim(), (count.get(p.trim()) ?? 0) + 1);
    for (const [p, n] of count) if (n >= 2) used.add(p);
  }
  const hits: string[] = [];
  for (const p of used) {
    for (const g of ctx.board.cards) {
      const packs = (g.themePacks ?? []).map((q) => q.trim());
      if (packs.includes(`${p} BokGak`) && !packs.includes(p)) hits.push(`  걸림: ${mark(ctx, g)} — '${p} BokGak'에만 있다. '${p}' 묶음이 있는 판에는 두지 않는다`);
      if (exclusiveFusionPacks(g, ctx.byId).includes(p)) hits.push(`  걸림: ${mark(ctx, g)} — 재료가 모두 '${p}' 기프트인 전용 융합이다. 플레이어에게는 '${p}' 기프트라 '${p}' 묶음이 있는 판에는 두지 않는다 (D-039)`);
    }
  }
  out.push(...(hits.length > 0 ? hits : [`  없음 (본 테마팩: ${[...used].join(', ') || '없음'})`]));
  return out;
}

/** 묶음 j보다 i가 먼저 힌트로 나오는가. level이 같으면 배열 순서 (D-017) */
const hintBefore = (groups: BoardGroup[], i: number, j: number): boolean => groups[i]!.level < groups[j]!.level || (groups[i]!.level === groups[j]!.level && i < j);

/** 두 이름이 공유하는 가장 긴 부분 문자열 (공백 빼고 2자 이상). 없으면 '' */
export function sharedNamePart(a: string, b: string): string {
  const x = a.replace(/\s+/g, '');
  const y = b.replace(/\s+/g, '');
  let best = '';
  for (let i = 0; i < x.length; i++) {
    for (let j = i + best.length + 1; j <= x.length; j++) {
      if (y.includes(x.slice(i, j))) best = x.slice(i, j);
      else break;
    }
  }
  return best.length >= 2 ? best : '';
}

function hintLines(ctx: Ctx): string[] {
  const groups = ctx.board.groups!;
  const out = ['== 6. 힌트 두 장 (각 묶음의 처음 두 장, D-014·D-022) =='];
  let warn = 0;
  let check = 0;
  const push = (line: string, risky: boolean): void => {
    if (risky) warn++;
    out.push(`  ${risky ? '주의' : '괜찮음'}: ${line}`);
  };
  groups.forEach((grp, gi) => {
    for (const c of grp.gifts.slice(0, 2)) {
      const me = `${c.nameKo}[묶음 ${gi}]`;
      groups.forEach((other, oj) => {
        if (oj === gi) return;
        const higher = hintBefore(groups, gi, oj);
        const there = `묶음 ${oj}(level ${other.level} ${other.label})`;
        const why = higher ? ' — 그 묶음이 힌트 때 아직 안 풀려 있을 수 있다' : ' — 그 묶음은 힌트 때 이미 풀려 있다';
        // (a) 판정 조건 (D-022, src/puzzles.test.ts와 같은 검사)
        const conds = [other.strict, other.loose ?? other.strict];
        if (conds.some((cd) => matchesCondition(c, cd))) {
          warn++;
          out.push(`  실패(D-022): ${me}가 ${there}의 판정 조건에도 맞는다. npm test가 잡는다`);
        }
        // (b) 눈에 보이는 공통 속성 (출처·라벨 글자)
        for (const a of groupAttrs(other, ctx.byId).filter((x) => x.visible)) {
          if (a.test(c)) push(`${me} → ${there}의 '${a.text}'에도 맞는다${why}`, higher);
        }
        for (const x of other.gifts) {
          // (c) 융합 결과 쪽: 다른 묶음 카드를 재료로 만든 융합 (세트 5 리뷰)
          if ((c.fusionOf ?? []).includes(x.id)) push(`${me} = 융합(재료에 ${x.nameKo}[묶음 ${oj}]) → ${there}를 가리킬 수 있다${why}`, higher);
          // 재료 쪽: 다른 묶음 카드의 재료. 융합 결과처럼 보이지는 않아 참고만 (세트 4 LCB 판단)
          if ((x.fusionOf ?? []).includes(c.id)) out.push(`  참고: ${me} → ${x.nameKo}[묶음 ${oj}]의 융합 재료. 재료 카드는 융합 결과처럼 보이지 않아 보통 괜찮다`);
          // (e) 이름 겹침 (T8 세트 5: 자율 작동식 관절과 의체관절 서보모터)
          const part = sharedNamePart(c.nameKo, x.nameKo);
          if (part) {
            check++;
            out.push(`  확인: ${me}와 ${x.nameKo}[묶음 ${oj}]의 이름에 '${part}'${why}. 힌트 두 장이 그 묶음처럼 읽히는지 사람이 본다`);
          }
        }
        // (d) 재료의 테마팩: 다른 묶음이 테마팩 묶음이고, 이 카드가 그 테마팩(BokGak 포함) 기프트를 재료로 만든 융합
        for (const p of commonPacks(other.gifts)) {
          const mats = (c.fusionOf ?? []).map((id) => ctx.byId.get(id)).filter((m): m is Gift => m !== undefined && (m.themePacks ?? []).some((q) => packFamily(q) === p));
          if (mats.length > 0) push(`${me} = '${p}' 계열(${mats.map((m) => m.nameKo).join(', ')})로 만든 융합 → ${there}${why}`, higher);
        }
      });
    }
  });
  out.push(`  주의·실패 ${warn}개, 확인 ${check}개. 이름 뜻 함정(예: 고혈)과 판 밖 지식은 이 검사로 못 잡는다. 처음 두 장을 사람이 한 번 더 본다.`);
  return out;
}

function overlapLines(ctx: Ctx, puzzles: Puzzle[]): string[] {
  // 번호가 있으면 그보다 앞 세트하고만 비교한다 (그 세트를 만들 때 있던 세트)
  const no = ctx.board.no;
  const others = puzzles.filter((p) => p.id !== ctx.board.id && (no === undefined || p.no < no));
  const out = [`== 7. 기존 세트와 겹침 (참고만, D-036${no === undefined ? '' : `, 세트 ${no}보다 앞 번호만`}) ==`];
  if (others.length === 0) return [...out, '  기존 세트 없음'];
  const ex = existingGroups(others);
  const nos = [...new Set(others.map((p) => p.no))].sort((a, b) => a - b);
  /** 마지막 세트부터 거꾸로 그 종류가 이어진 세트 번호 */
  const streak = (kindNos: number[]): number[] => {
    const run: number[] = [];
    for (let i = nos.length - 1; i >= 0 && kindNos.includes(nos[i]!); i--) run.unshift(nos[i]!);
    return run;
  };
  const groups = ctx.board.groups;
  if (groups) {
    groups.forEach((grp, gi) => {
      const kind = conditionKind(grp.strict);
      const subject = conditionSubject(grp.strict);
      const sameKind = ex.filter((e) => e.kind === kind);
      const kindNos = [...new Set(sameKind.map((e) => e.setNo))].sort((a, b) => a - b);
      out.push(`  묶음 ${gi} [${kind}${subject ? `: ${subject}` : ''}] ${grp.label}`);
      const run = streak(kindNos);
      const runText = run.length === 0 ? '' : ` — 직전 ${run.length}세트 연속(${run.join('·')})`;
      out.push(`    같은 종류: ${kindNos.length === 0 ? '없음' : `세트 ${kindNos.join('·')} (${kindNos.length}/${nos.length})`}${runText}`);
      if (kind === '사람 판단(효과·뜻)' && sameKind.length > 0) out.push(`      라벨: ${sameKind.map((e) => `세트 ${e.setNo} '${e.label}'`).join(', ')}`);
      const sameLabel = ex.filter((e) => squash(e.label) === squash(grp.label));
      if (sameLabel.length > 0) out.push(`    참고 같은 라벨: ${sameLabel.map((e) => `세트 ${e.setNo}`).join(', ')}`);
      const sameSubject = subject ? sameKind.filter((e) => e.subject === subject) : [];
      if (sameSubject.length > 0) out.push(`    참고 같은 대상: ${sameSubject.map((e) => `세트 ${e.setNo} '${e.label}'`).join(', ')}`);
    });
    const comp = (ks: Kind[]): string => [...ks].sort().join(' + ');
    const mine = comp(groups.map((g) => conditionKind(g.strict)));
    const same = others.filter((p) => comp(p.groups.map((g) => conditionKind(g.predicate.strict))) === mine);
    out.push(`  판 구성: ${mine}${same.length > 0 ? ` — 참고 같은 구성: 세트 ${same.map((p) => p.no).join('·')}` : ''}`);
  }
  const reuse = ex
    .map((e) => ({ e, shared: ctx.board.cards.filter((g) => e.keys.includes(normalizeKey(g.wikiKey))) }))
    .filter((r) => r.shared.length > 0);
  if (reuse.length === 0) out.push('  기존 세트에 나온 카드: 없음');
  for (const r of reuse) out.push(`  ${r.shared.length >= 2 ? '참고: ' : ''}세트 ${r.e.setNo} '${r.e.label}'의 카드 ${r.shared.length}장: ${r.shared.map((g) => g.nameKo).join(', ')}`);
  return out;
}

export function draftPuzzle(board: Board, puzzles: Puzzle[]): Puzzle {
  if (!board.groups) throw new Error('4묶음 × 4장이어야 초안을 만든다');
  const no = board.no ?? Math.max(0, ...puzzles.map((p) => p.no)) + 1;
  return {
    id: board.id ?? `${String(no).padStart(2, '0')}-draft`,
    no,
    title: board.title ?? '(제목)',
    groups: board.groups.map((g) => ({
      level: g.level as 0 | 1 | 2 | 3,
      label: g.label,
      note: g.note,
      members: g.gifts.map((x) => x.wikiKey),
      predicate: g.loose ? { strict: g.strict, loose: g.loose } : { strict: g.strict },
    })),
  };
}

function validatorLines(board: Board, gifts: Gift[], puzzles: Puzzle[]): string[] {
  const out = ['== 8. 검증기 규칙 1~6 (스냅샷 규칙 7은 빼고 본다) =='];
  const draft = draftPuzzle(board, puzzles);
  const r = validatePuzzle(draft, gifts);
  const errs = r.errors.filter((e) => e.rule !== 7);
  out.push(...(errs.length === 0 ? ['  통과'] : errs.map((e) => `  실패 [규칙 ${e.rule}] ${e.message}`)));
  for (const w of r.warnings) out.push(`  경고: ${w}`);
  if (!board.fromPuzzle) {
    out.push('  판정 조건은 라벨로 짐작한 것이다. 초안의 strict를 확인하고, 3절의 다른 카드 중 그럴듯한 것은 loose에 넣는다.');
    const todo = board.groups!.filter((g) => !g.note).length;
    if (todo > 0) out.push(`  초안에서 note(함정 해설) ${todo}개가 비어 있다.`);
  }
  return out;
}

export interface BoardOptions {
  grep?: string[];
  /** 위키 강화판 색인. 없으면 9절에서 강화판 확인을 건너뛴다 */
  wiki?: WikiIndex;
}

/** 판 보고서 전체. 묶음이 없으면 1·2·4·5·7·9절만 낸다. */
export function boardReport(board: Board, gifts: Gift[], puzzles: Puzzle[], opts: BoardOptions = {}): string[] {
  const ctx = makeCtx(board, gifts);
  const head = `판: ${board.title ?? '(제목 없음)'} — 카드 ${board.cards.length}장, ${board.groups ? '4묶음' : '묶음 없음(후보 목록)'}${board.fromPuzzle ? ', 퍼즐 JSON의 판정 조건' : ''}`;
  const out = [head];
  if (board.cards.length !== 16) out.push(`  주의: 판은 16장이어야 한다 (지금 ${board.cards.length}장)`);
  out.push(...tableLines(ctx), ...countLines(ctx));
  if (board.groups) out.push(...attrLines(ctx));
  out.push(...grepLines(ctx, opts.grep ?? []), ...bokgakLines(ctx));
  if (board.groups) out.push(...hintLines(ctx));
  out.push(...overlapLines(ctx, puzzles));
  if (board.groups) out.push(...validatorLines(board, gifts, puzzles));
  out.push(...effectBoardLines(board.cards, ctx.groupOf, board.groups?.map((g) => g.label) ?? null, opts.wiki));
  if (board.groups) out.push(...flowLines(board.groups, ctx.byId));
  return out;
}

/** 함정 판정에 쓰는 묶음 조건: strict·loose와 출처·키워드·라벨 글자 공통 속성 (티어·무키워드 제외) */
function candidateTest(g: BoardGroup, byId?: Map<number, Gift>): (c: Gift) => boolean {
  const conds = [g.strict, g.loose ?? g.strict];
  const attrs = groupAttrs(g, byId).filter(trapAttr);
  return (c) => g.gifts.includes(c) || conds.some((cd) => matchesCondition(c, cd)) || attrs.some((a) => a.test(c));
}

export interface SolveFlow {
  /** 예상 풀이 순서 (묶음 인덱스, level 순, 같으면 배열 순) */
  order: number[];
  /** 단계마다 남은 묶음별 후보 수. stages[0]은 16장, [1]은 12장, [2]는 8장 */
  stages: Map<number, number>[];
  /** 마지막 8장에서 두 묶음의 조건에 다 맞는 카드 */
  cross: Gift[];
  /** 첫 줄(level 0 묶음)이 풀린 뒤에도 남는 함정 카드 */
  liveTraps: Gift[];
}

/** 풀이 흐름 (D-037): 쉬운 줄 하나 → 12장에서 딱 4장인 묶음 → 마지막 8장에서 교차 함정 */
export function solveFlow(groups: BoardGroup[], byId?: Map<number, Gift>): SolveFlow {
  const order = groups.map((_, i) => i).sort((a, b) => (hintBefore(groups, a, b) ? -1 : 1));
  const tests = groups.map((g) => candidateTest(g, byId));
  const stages = [0, 1, 2].map((k) => {
    const left = order.slice(k);
    const pool = left.flatMap((gi) => groups[gi]!.gifts);
    return new Map(left.map((gi) => [gi, pool.filter(tests[gi]!).length]));
  });
  const [a, b] = [order[2]!, order[3]!];
  const cross = [...groups[a]!.gifts.filter(tests[b]!), ...groups[b]!.gifts.filter(tests[a]!)];
  const live = trapDirections(groups, byId).filter((t) => t.home !== order[0]).map((t) => t.card);
  return { order, stages, cross, liveTraps: [...new Set(live)] };
}

function flowLines(groups: BoardGroup[], byId?: Map<number, Gift>): string[] {
  const f = solveFlow(groups, byId);
  const name = (gi: number): string => `묶음 ${gi}(${groups[gi]!.label})`;
  const counts = (m: Map<number, number>): string => [...m].map(([gi, n]) => `${name(gi)} ${n}장`).join(', ');
  const out = ['== 10. 풀이 흐름 (D-037: 쉬운 줄 → 12장에서 딱 4장 → 마지막 8장 교차 함정) =='];
  out.push('  후보 = 그 묶음 조건(strict·loose)이나 출처·키워드·라벨 글자 공통 속성에 맞는 남은 카드. 효과 묶음은 loose에 함정을 적어야 센다');
  const s0 = f.stages[0]!.get(f.order[0]!)!;
  out.push(`  16장: ${counts(f.stages[0]!)}`);
  out.push(s0 === 4 ? `    괜찮음: 첫 줄 ${name(f.order[0]!)} 후보가 딱 4장` : `    주의: 첫 줄 ${name(f.order[0]!)} 후보가 ${s0}장. 첫 줄은 처음부터 딱 4장이어야 쉽게 빠진다`);
  const s1 = f.stages[1]!.get(f.order[1]!)!;
  const others1 = f.order.slice(2).map((gi) => f.stages[1]!.get(gi)!);
  out.push(`  12장: ${counts(f.stages[1]!)}`);
  out.push(s1 === 4 ? `    괜찮음: ${name(f.order[1]!)} 후보가 딱 4장` : `    주의: ${name(f.order[1]!)} 후보가 ${s1}장. 12장 단계에서 딱 4장인 묶음이 다음 줄이 된다`);
  out.push(others1.some((n) => n > 4) ? '    괜찮음: 남은 묶음 중 후보가 4장보다 많은 묶음이 있다 (함정이 살아 있다)' : '    참고: 12장 단계에 함정이 없다. 남은 묶음이 모두 딱 4장이다');
  out.push(`  8장: ${counts(f.stages[2]!)}`);
  out.push(
    f.cross.length > 0
      ? `    괜찮음: 마지막 두 묶음 사이 교차 함정 ${f.cross.map((c) => c.nameKo).join(', ')}`
      : '    주의: 마지막 8장에 두 묶음 조건에 다 맞는 카드가 없다. 마지막 고민거리가 지식뿐이다',
  );
  const n = f.liveTraps.length;
  out.push(
    n >= 1 && n <= 3
      ? `  첫 줄 뒤에도 남는 함정 ${n}장 (1~3장 권장, 실수 4번보다 적게): ${f.liveTraps.map((c) => c.nameKo).join(', ')}`
      : n === 0
        ? '  주의: 첫 줄 뒤에 남는 함정이 없다. level 0에 집이 있는 함정은 첫 줄과 함께 사라진다'
        : `  주의: 첫 줄 뒤에도 남는 함정 ${n}장. 실수 4번에 비해 많다 (1~3장 권장): ${f.liveTraps.map((c) => c.nameKo).join(', ')}`,
  );
  return out;
}

// ── 데이터 전체 훑기 (후보 고르기) ──

export function findReport(term: string, gifts: Gift[]): string[] {
  const q = term.trim();
  const low = q.toLowerCase();
  const byName = gifts.filter((g) => g.nameKo.includes(q) || g.wikiKey.toLowerCase().includes(low));
  const byDesc = gifts.filter((g) => g.descKo?.includes(q));
  const line = (g: Gift): string => `  ${short(g)} = ${g.wikiKey}${g.themePacks?.length ? ` | ${g.themePacks.join(', ')}` : ''}${isFusion(g) ? ' | 융합' : ''}`;
  return [`이름·wikiKey에 '${q}': ${byName.length}개`, ...byName.map(line), `설명문에 '${q}': ${byDesc.length}개`, ...byDesc.map((g) => `${line(g)}\n      ${snippet(g.descKo!, q)}`)];
}

export function packReport(gifts: Gift[], name?: string): string[] {
  if (name === undefined || name.trim() === '') {
    const fam = new Map<string, { orig: number; bok: number }>();
    for (const g of gifts)
      for (const p of g.themePacks ?? []) {
        const f = fam.get(packFamily(p)) ?? { orig: 0, bok: 0 };
        if (isBokGak(p)) f.bok++;
        else f.orig++;
        fam.set(packFamily(p), f);
      }
    return ['테마팩 (원판 장수 / BokGak 장수)', ...[...fam].sort((a, b) => a[0].localeCompare(b[0], 'ko')).map(([p, f]) => `  ${p}: ${f.orig}${f.bok ? ` / BokGak ${f.bok}` : ''}`)];
  }
  const fam = packFamily(name);
  const members = gifts.filter((g) => (g.themePacks ?? []).some((p) => packFamily(p) === fam));
  if (members.length === 0) return [`'${fam}' 테마팩 고유 기프트가 없다. 인자 없이 pack을 돌려 이름을 확인한다.`];
  const out = [`'${fam}' 테마팩 고유 기프트 ${members.length}개 (BokGak만 = D-028로 원판 묶음 판에 두지 않음)`];
  for (const g of members) {
    const packs = (g.themePacks ?? []).filter((p) => packFamily(p) === fam).map((p) => p.trim());
    const tag = packs.includes(fam) ? (packs.length > 1 ? '원판·BokGak' : '원판') : 'BokGak만';
    out.push(`  [${tag}] ${short(g)} = ${g.wikiKey}`);
  }
  const ids = new Set(members.map((g) => g.id));
  const results = gifts.filter((g) => (g.fusionOf ?? []).some((id) => ids.has(id)));
  if (results.length > 0) {
    out.push('이 테마팩 기프트를 재료로 쓰는 융합 결과 (어느 테마팩의 고유 기프트도 아니다, D-024)');
    const byId = new Map(gifts.map((g) => [g.id, g]));
    for (const r of results) out.push(`  ${short(r)} = ${(r.fusionOf ?? []).map((id) => byId.get(id)?.nameKo ?? `#${id}`).join(' + ')}`);
  }
  return out;
}

export function fusionReport(gifts: Gift[]): string[] {
  const byId = new Map(gifts.map((g) => [g.id, g]));
  const results = gifts.filter(isFusion);
  const mat = (id: number): string => {
    const m = byId.get(id);
    if (!m) return `#${id}`;
    const fams = [...new Set((m.themePacks ?? []).map(packFamily))];
    return fams.length ? `${m.nameKo}(${fams.join('·')})` : m.nameKo;
  };
  return [`융합으로만 나오는 기프트 ${results.length}개 (재료 옆 괄호는 재료의 테마팩)`, ...results.map((r) => `  ${short(r)} = ${(r.fusionOf ?? []).map(mat).join(' + ')}`)];
}

// ── 파일 ──

/** --out 경로 검사. 쓰면 안 되면 이유를, 괜찮으면 null을 돌려준다. */
export function outPathProblem(out: string, root: string, cwd = process.cwd()): string | null {
  const abs = resolve(cwd, out);
  let rel = relative(root, abs).replace(/\\/g, '/');
  if (process.platform === 'win32') rel = rel.toLowerCase();
  for (const dir of ['puzzles', 'src/data']) {
    if (rel === dir || rel.startsWith(`${dir}/`)) return `${dir}/ 안에는 쓰지 않는다. 다른 경로에 쓰고 사람이 옮긴다`;
  }
  if (existsSync(abs)) return '이미 있는 파일이다. 새 경로를 준다';
  return null;
}

const readText = (path: string): string => stripBom(readFileSync(path, 'utf8'));

export function loadPuzzles(dir: string, log: (l: string) => void = () => {}): Puzzle[] {
  if (!existsSync(dir)) return [];
  const out: Puzzle[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    try {
      out.push(JSON.parse(readText(join(dir, f))) as Puzzle);
    } catch (e) {
      log(`기존 퍼즐 ${f}를 읽지 못해 건너뛴다 (${(e as Error).message})`);
    }
  }
  return out;
}

export interface DraftCliOptions {
  root: string;
  giftsPath: string;
  puzzlesDir: string;
  /** 위키 스냅샷 폴더. 없으면 <root>/data/raw */
  rawDir?: string;
  cwd?: string;
}

const USAGE = [
  '사용법: npm run puzzles:draft -- <명령>',
  '  sets                                   기존 세트의 묶음 종류',
  '  find <글자>                             이름·wikiKey·설명문에서 찾기',
  '  pack [테마팩]                           테마팩 목록 / 그 테마팩의 고유 기프트',
  '  fusion                                 융합으로만 나오는 기프트와 재료',
  '  tags [ID]                              상태 효과 ID 목록 / 그 ID의 기프트 (쓰임별, 강화판 변화)',
  '  slots [번호]                           편성 N번 전용 효과 / 그 번호의 기프트 (강화판 변화)',
  '  factions [소속]                        설명문의 소속 계열 / 그 소속이 나오는 기프트',
  '  board <판.txt|퍼즐.json> [--grep <글자>]... [--draft | --out <새 경로>]',
].join('\n');

/** 종료 코드를 돌려준다. */
export function runDraft(argv: string[], opts: DraftCliOptions, log: (l: string) => void): number {
  const [cmd, ...rest] = argv;
  if (cmd === undefined || cmd === '-h' || cmd === '--help') {
    log(USAGE);
    return cmd === undefined ? 1 : 0;
  }
  if (!existsSync(opts.giftsPath)) {
    log(`기프트 데이터가 없다: ${opts.giftsPath}. 먼저 npm run data:build`);
    return 1;
  }
  const gifts = (JSON.parse(readText(opts.giftsPath)) as GiftData).gifts;
  const puzzles = loadPuzzles(opts.puzzlesDir, log);
  const loadWiki = (): WikiIndex | undefined => {
    const path = latestWikiPath(opts.rawDir ?? join(opts.root, 'data', 'raw'));
    return path ? parseWikiVariants(readText(path)) : undefined;
  };
  const print = (lines: string[]): number => {
    for (const l of lines) log(l);
    return 0;
  };

  switch (cmd) {
    case 'sets':
      return print(setsReport(puzzles));
    case 'find':
      if (rest.length === 0) return print(['찾을 글자를 준다: find <글자>']) + 1;
      return print(findReport(rest.join(' '), gifts));
    case 'pack':
      return print(packReport(gifts, rest.join(' ')));
    case 'fusion':
      return print(fusionReport(gifts));
    case 'tags':
      return print(tagsReport(gifts, loadWiki(), rest.join(' ')));
    case 'slots':
      return print(slotsReport(gifts, loadWiki(), rest.join(' ')));
    case 'factions':
      return print(factionsReport(gifts, rest.join(' ')));
    case 'board':
      break;
    default:
      log(`모르는 명령: ${cmd}\n${USAGE}`);
      return 1;
  }

  let file: string | undefined;
  const grep: string[] = [];
  let draft = false;
  let outPath: string | undefined;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a === '--grep' && rest[i + 1] !== undefined) grep.push(rest[++i]!);
    else if (a === '--draft') draft = true;
    else if (a === '--out' && rest[i + 1] !== undefined) outPath = rest[++i]!;
    else if (!a.startsWith('--') && file === undefined) file = a;
    else {
      log(`알 수 없는 인자: ${a}\n${USAGE}`);
      return 1;
    }
  }
  if (file === undefined) {
    log(`판 파일을 준다.\n${USAGE}`);
    return 1;
  }
  const path = resolve(opts.cwd ?? process.cwd(), file);
  if (!existsSync(path)) {
    log(`파일이 없다: ${path}`);
    return 1;
  }
  let res: BoardResult;
  try {
    const text = readText(path);
    res = path.toLowerCase().endsWith('.json') ? boardFromPuzzle(JSON.parse(text) as Puzzle, gifts) : boardFromPlan(parsePlan(text), gifts);
  } catch (e) {
    log(`판 파일을 읽지 못했다: ${(e as Error).message}`);
    return 1;
  }
  if (!res.board) {
    for (const e of res.errors) log(`오류: ${e}`);
    return 1;
  }
  const board = res.board;

  if (draft || outPath !== undefined) {
    if (!board.groups) {
      log('초안은 4묶음 × 4장일 때만 만든다.');
      return 1;
    }
    const json = JSON.stringify(draftPuzzle(board, puzzles), null, 2) + '\n';
    if (draft) {
      log(json.trimEnd());
      return 0;
    }
    const problem = outPathProblem(outPath!, opts.root, opts.cwd);
    if (problem) {
      log(`초안을 쓰지 않았다: ${problem}`);
      return 1;
    }
    writeFileSync(resolve(opts.cwd ?? process.cwd(), outPath!), json);
    log(`초안을 썼다: ${outPath}`);
  }
  return print(boardReport(board, gifts, puzzles, { grep, wiki: loadWiki() }));
}

const root = fileURLToPath(new URL('..', import.meta.url));

function isDirectRun(): boolean {
  if (!process.argv[1]) return false;
  try {
    return realpathSync.native(resolve(process.argv[1])) === realpathSync.native(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  const code = runDraft(process.argv.slice(2), { root, giftsPath: join(root, 'src/data/gifts.json'), puzzlesDir: join(root, 'puzzles') }, (l) => console.log(l));
  process.exit(code);
}
