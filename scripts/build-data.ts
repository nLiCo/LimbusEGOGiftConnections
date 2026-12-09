// 위키 파싱 결과 + 클라이언트 추출본 + 아이콘 스냅샷을 결합해 src/data/gifts.json을 만든다 (T4).
// 네트워크를 쓰지 않는다. 입력은 전부 data/raw/의 스냅샷이다 (D-019).
// 실행은 `npm run data:build` (scripts/data-build.ts).
//
// themePack·fusionOf는 채우지 않는다 (T12, D-011).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeKey } from '../src/keys.ts';
import type { Gift, GiftData } from '../src/types.ts';
import { wikiContentHash, type IconEntry, type IconSnapshot } from './fetch-icons.ts';
import type { LocalizeExtract } from './fetch-localize.ts';
import { resolveGiftId, type GiftName } from './names.ts';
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

export interface BuildInput {
  wiki: readonly WikiGift[];
  names: readonly GiftName[];
  icons: Record<string, IconEntry>;
  /** 결합에 쓴 data/raw/ 파일 이름들 */
  sources: readonly string[];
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

/** 결합에 쓸 data/raw/ 파일 이름 세 개 */
export interface RawSources {
  wiki: string;
  localize: string;
  icons: string;
}

/** data/raw/에서 결합에 쓸 스냅샷 세 개를 고른다 (위키·아이콘은 최신 날짜, 추출본은 하나). */
export function pickSources(rawDir: string): RawSources {
  const wiki = pickLatest(rawDir, /^wiki-egogift-\d{4}-\d{2}-\d{2}\.lua$/, 'wiki-egogift-<날짜>.lua');
  const locs = readdirSync(rawDir).filter((f) => /^localize-[0-9a-f]{40}\.json$/.test(f));
  if (locs.length !== 1) {
    throw new Error(`${rawDir}에 localize-<커밋해시>.json이 정확히 하나 있어야 한다 (D-016). 지금 ${locs.length}개: ${locs.join(', ')}`);
  }
  const icons = pickLatest(rawDir, /^icons-\d{4}-\d{2}-\d{2}\.json$/, 'icons-<날짜>.json (아이콘 스냅샷)');
  return { wiki, localize: locs[0]!, icons };
}

/** data/raw/를 읽어 결합한다. 쓰지는 않는다. 파일을 안 주면 pickSources로 고른다. */
export function buildFromRaw(rawDir: string, src: RawSources = pickSources(rawDir)): BuildResult & { warnings: string[] } {
  const read = (f: string) => readFileSync(join(rawDir, f), 'utf8').replace(/^﻿/, '');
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
  const result = buildGiftData({ wiki, names: extract.gifts, icons: iconSnap.icons, sources: [src.wiki, src.localize, src.icons] });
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
  return lines;
}

/** data/raw/ → outPath. 결합 실패가 있어도 쓴다 (실패한 기프트는 gifts.json에 없다). */
export function runBuild(rawDir: string, outPath: string, log: (line: string) => void): void {
  const r = buildFromRaw(rawDir);
  writeFileSync(outPath, serializeGiftData(r.data));
  log(`저장: ${outPath} (generatedAt ${r.data.generatedAt}, sources ${r.data.sources.join(', ')})`);
  for (const line of formatReport(r, r.data.gifts.length + r.failures.length)) log(line);
}
