// 위키 `Module:EgoGift/data` 원문(Lua 테이블)을 파싱한다 (T2). 규칙은 docs/DATA.md 1절.
// 실행: npx tsx scripts/parse-wiki.ts [data/raw/wiki-egogift-<날짜>.lua]  — 개수 요약만 출력한다.
// 결과를 파일로 쓰는 일은 T4(build-data)가 한다.
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeKey } from '../src/keys.ts';
import type { Keyword, Sin, Tier } from '../src/types.ts';

export interface WikiGift {
  wikiKey: string;     // 모듈 키 그대로 (예: "Hot ‘n Juicy Drumstick (MD)")
  nameEn: string;      // name 필드에서 위키 표기를 벗긴 값. 클라이언트 EN 이름과 결합하는 키
  tier: Tier;
  keyword: Keyword;
  sin: Sin;
  cost: number | null;
  section: string;     // 구역 제목 (참고용, 출처 판정에 쓰지 않음)
  imgname?: string;    // 아이콘 파일 이름이 name과 다를 때만 (T4)
  descEn: string;      // desc에서 위키 틀을 벗긴 값
}

export type ExcludeReason = 'legacy' | 'noTier' | 'mdTwin';

export interface WikiParseResult {
  gifts: WikiGift[];
  stats: {
    entries: number;   // 모든 항목 (강화판 포함)
    enhanced: number;  // 키 끝이 + / ++
    base: number;      // entries - enhanced. DATA.md의 "기본 항목"
    legacy: number;
    noTier: number;
    mdTwin: number;    // 같은 이름의 "(MD)" 항목이 있어 버린 일반판
    kept: number;
  };
  excluded: { wikiKey: string; reason: ExcludeReason }[];
}

const KEYWORDS: Record<string, Keyword> = {
  Burn: 'burn', Bleed: 'bleed', Tremor: 'tremor', Rupture: 'rupture', Sinking: 'sinking',
  Poise: 'poise', Charge: 'charge', Slash: 'slash', Pierce: 'pierce', Blunt: 'blunt',
};
const SINS: readonly Sin[] = ['wrath', 'lust', 'sloth', 'gluttony', 'gloom', 'pride', 'envy'];
const TIERS: readonly Tier[] = ['I', 'II', 'III', 'IV', 'V', 'EX'];
const MD_SUFFIX = ' (MD)';

/** 화면·결합용으로 위키 표기를 벗긴다. 게임 문구의 `<Bloodfiend>` 같은 꺾쇠는 남긴다. */
export function stripWikiMarkup(s: string): string {
  return s
    .replace(/\{\{StatusEffect\|([^|}]+)(?:\|[^}]*)?\}\}/g, '$1')
    .replace(/\{\{[^|}]+\|([^|}]+)(?:\|[^}]*)?\}\}/g, '$1') // 다른 틀은 첫 인자
    .replace(/\{\{([^|}]+)\}\}/g, '$1')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:b|i|u|s|small|big|sup|sub|span|font|div|p)(?:\s[^>]*)?>/gi, '')
    .replace(/'{2,}/g, '') // ''' 굵게, '' 기울임. 홑따옴표 하나는 남긴다
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .trim();
}

function unescapeLua(s: string): string {
  return s.replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c));
}

/** `name = "...", tier = "II", cost = 198` 같은 한 줄 테이블 본문을 필드로 나눈다. */
export function parseFields(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  let i = 0;
  const skip = () => {
    while (i < body.length && /[\s,]/.test(body[i]!)) i++;
  };
  while (true) {
    skip();
    if (i >= body.length) break;
    const id = /^[A-Za-z_]\w*/.exec(body.slice(i));
    if (!id) throw new Error(`필드 이름을 읽지 못했다: ${JSON.stringify(body.slice(i, i + 40))}`);
    i += id[0].length;
    while (/\s/.test(body[i] ?? '')) i++;
    if (body[i] !== '=') throw new Error(`'=' 이 없다: ${JSON.stringify(body.slice(i, i + 40))}`);
    i++;
    while (/\s/.test(body[i] ?? '')) i++;
    let value: string;
    if (body[i] === '"') {
      const m = /^"((?:[^"\\]|\\.)*)"/.exec(body.slice(i));
      if (!m) throw new Error(`닫히지 않은 문자열: ${JSON.stringify(body.slice(i, i + 40))}`);
      value = unescapeLua(m[1]!);
      i += m[0].length;
    } else {
      const end = body.indexOf(',', i);
      value = body.slice(i, end === -1 ? body.length : end).trim();
      i = end === -1 ? body.length : end;
    }
    out[id[0]] = value;
  }
  return out;
}

const ENTRY_RE = /^\["((?:[^"\\]|\\.)*)"\]\s*=\s*\{(.*)\},?$/;

interface RawEntry { key: string; section: string; fields: Record<string, string> }

export function parseWikiEgoGift(raw: string): WikiParseResult {
  const entries: RawEntry[] = [];
  let section = '';
  for (const [i, line] of raw.split(/\r?\n/).entries()) {
    const s = line.trim();
    if (s === '' || s === 'return {' || s === '}') continue;
    if (s.startsWith('--')) {
      section = s.replace(/^-+/, '').trim();
      continue;
    }
    const m = ENTRY_RE.exec(s);
    if (!m) throw new Error(`${i + 1}행을 해석하지 못했다: ${JSON.stringify(s.slice(0, 80))}`);
    entries.push({ key: unescapeLua(m[1]!), section, fields: parseFields(m[2]!) });
  }

  const excluded: WikiParseResult['excluded'] = [];
  const baseEntries = entries.filter((e) => !/\+$/.test(e.key));
  const candidates: RawEntry[] = [];
  for (const e of baseEntries) {
    // Legacy: 키에 (Legacy…)가 붙었거나 (Legacy) 구역 안. 둘 중 하나만으로는 빠지는 항목이 있다.
    if (e.key.includes('(Legacy') || e.section.includes('(Legacy')) {
      excluded.push({ wikiKey: e.key, reason: 'legacy' });
    } else if (!e.fields.tier) {
      excluded.push({ wikiKey: e.key, reason: 'noTier' });
    } else {
      candidates.push(e);
    }
  }

  // "X (MD)"가 있으면 일반판 "X"는 버린다 (거울 던전판을 쓴다).
  const mdBases = new Set(
    candidates.filter((e) => e.key.endsWith(MD_SUFFIX)).map((e) => normalizeKey(e.key.slice(0, -MD_SUFFIX.length))),
  );
  const gifts: WikiGift[] = [];
  for (const e of candidates) {
    if (!e.key.endsWith(MD_SUFFIX) && mdBases.has(normalizeKey(e.key))) {
      excluded.push({ wikiKey: e.key, reason: 'mdTwin' });
      continue;
    }
    gifts.push(toWikiGift(e));
  }

  const count = (r: ExcludeReason) => excluded.filter((x) => x.reason === r).length;
  return {
    gifts,
    stats: {
      entries: entries.length,
      enhanced: entries.length - baseEntries.length,
      base: baseEntries.length,
      legacy: count('legacy'),
      noTier: count('noTier'),
      mdTwin: count('mdTwin'),
      kept: gifts.length,
    },
    excluded,
  };
}

function toWikiGift({ key, section, fields: f }: RawEntry): WikiGift {
  const where = `"${key}"`;
  const tier = f.tier as Tier;
  if (!TIERS.includes(tier)) throw new Error(`${where}: 모르는 티어 ${JSON.stringify(f.tier)}`);
  const sin = f.sin as Sin;
  if (!SINS.includes(sin)) throw new Error(`${where}: 모르는 죄악 속성 ${JSON.stringify(f.sin)}`);
  let keyword: Keyword = 'none';
  if (f.category !== undefined) {
    const k = KEYWORDS[f.category];
    if (!k) throw new Error(`${where}: 모르는 키워드 ${JSON.stringify(f.category)}`);
    keyword = k;
  }
  if (f.name === undefined) throw new Error(`${where}: name이 없다`);
  const cost = f.cost === undefined ? null : Number(f.cost);
  if (cost !== null && !Number.isFinite(cost)) throw new Error(`${where}: cost가 숫자가 아니다 ${JSON.stringify(f.cost)}`);
  const gift: WikiGift = {
    wikiKey: key,
    nameEn: stripWikiMarkup(f.name),
    tier,
    keyword,
    sin,
    cost,
    section,
    descEn: stripWikiMarkup(f.desc ?? ''),
  };
  if (f.imgname !== undefined) gift.imgname = f.imgname;
  return gift;
}

const RAW_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'raw');

/** data/raw/에서 가장 최근 날짜의 위키 스냅샷 경로 */
export async function latestWikiSnapshot(): Promise<string> {
  const files = (await readdir(RAW_DIR)).filter((f) => /^wiki-egogift-\d{4}-\d{2}-\d{2}\.lua$/.test(f)).sort();
  const last = files.at(-1);
  if (!last) throw new Error(`${RAW_DIR}에 wiki-egogift-*.lua가 없다. npx tsx scripts/fetch-wiki.ts 로 받는다.`);
  return join(RAW_DIR, last);
}

async function main(): Promise<void> {
  const file = process.argv[2] ?? (await latestWikiSnapshot());
  const { stats, excluded } = parseWikiEgoGift(await readFile(file, 'utf8'));
  console.log(file);
  console.log(stats);
  console.log('mdTwin 제외:', excluded.filter((x) => x.reason === 'mdTwin').map((x) => x.wikiKey).join(', '));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
