// 위키 기프트 아이콘 URL을 api.php imageinfo로 조회해 data/raw/icons-<YYYY-MM-DD>.json에 저장한다 (T4, D-019).
// 실행: npx tsx scripts/fetch-icons.ts [data/raw/wiki-egogift-<날짜>.lua]
//   - 위키 스냅샷을 안 주면 data/raw/의 가장 최근 것을 쓴다.
//   - 이미지 파일은 받지 않는다. URL만 저장한다 (D-003).
//   - data:build는 네트워크 없이 이 스냅샷만 읽는다.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeKey } from '../src/keys.ts';
import { dateStamp } from './fetch-wiki.ts';
import { latestWikiSnapshot, parseFields, parseWikiEgoGift, type WikiGift } from './parse-wiki.ts';

export const WIKI_API_URL = 'https://limbuscompany.wiki.gg/api.php';
/** api.php가 한 번에 받는 제목 수 상한 (일반 사용자 기준) */
export const BATCH_SIZE = 50;
/** 개인 정보를 넣지 않은 일반 이름 */
const USER_AGENT = 'limbus-gift-connections-data-script';

const RAW_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'raw');

/** data/raw/icons-<날짜>.json의 한 항목 */
export interface IconEntry {
  /** 아이콘을 찾은 파일 제목. 못 찾았으면 처음 시도한 제목 */
  title: string;
  /** 위키가 돌려준 URL 그대로 (`%2C` 같은 인코딩과 뒤의 `?해시` 포함). 없으면 null */
  url: string | null;
}

/** data/raw/icons-<날짜>.json */
export interface IconSnapshot {
  /** 조회 대상 기프트를 뽑은 위키 스냅샷 파일 이름 */
  wikiSnapshot: string;
  /** 그 위키 스냅샷 내용의 해시 (wikiContentHash). 같은 날짜에 덮어쓴 스냅샷과 구별한다 */
  wikiSha256: string;
  /** 조회한 날짜 (YYYY-MM-DD) */
  fetchedAt: string;
  /** wikiKey → 아이콘. 키는 코드 단위 순으로 정렬 */
  icons: Record<string, IconEntry>;
}

/**
 * 위키 스냅샷 내용의 sha256 (16진수). 줄바꿈을 LF로 맞춘 뒤 계산한다.
 * Windows 체크아웃(core.autocrlf)은 CRLF라서 맞추지 않으면 같은 내용도 해시가 달라진다.
 */
export function wikiContentHash(text: string): string {
  return createHash('sha256').update(text.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
}

/** 위키 기프트 아이콘 파일 제목 규칙 (DATA.md 3절) */
export function iconTitle(name: string): string {
  return `File:${name} Gift.png`;
}

interface ImagePage {
  title?: string;
  /** 판정에는 쓰지 않는다. imageinfo가 있는지만 본다 */
  missing?: unknown;
  invalid?: unknown;
  known?: unknown;
  imageinfo?: { url?: string }[];
}

/** api.php `action=query&prop=imageinfo` 응답에서 쓰는 부분 */
export interface ImageInfoResponse {
  error?: { code?: string; info?: string };
  continue?: unknown;
  query?: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages?: Record<string, ImagePage> | ImagePage[];
  };
}

/**
 * 요청한 제목마다 이미지 URL을 찾는다. 요청 제목 → normalized → redirects(연쇄 포함) → 페이지 순으로 따라간다.
 * imageinfo에 URL이 있으면 그것을 쓴다. 설명 페이지가 없어도(missing) 파일은 있어 imageinfo가 올 수 있다.
 * imageinfo가 없으면(missing·invalid 포함) null이다.
 */
export function resolveImageInfo(requested: readonly string[], res: ImageInfoResponse): Map<string, string | null> {
  const q = res.query ?? {};
  const normalized = new Map((q.normalized ?? []).map((n) => [n.from, n.to]));
  const redirects = new Map((q.redirects ?? []).map((r) => [r.from, r.to]));
  const pages = Array.isArray(q.pages) ? q.pages : Object.values(q.pages ?? {});
  const byTitle = new Map<string, ImagePage>();
  for (const p of pages) if (p.title !== undefined) byTitle.set(p.title, p);

  const out = new Map<string, string | null>();
  for (const title of requested) {
    let t = normalized.get(title) ?? title;
    const seen = new Set([t]);
    while (redirects.has(t)) {
      t = redirects.get(t)!;
      if (seen.has(t)) break; // 순환 넘겨주기
      seen.add(t);
    }
    out.set(title, byTitle.get(t)?.imageinfo?.[0]?.url ?? null);
  }
  return out;
}

export type FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

export interface QueryOptions {
  fetch?: FetchLike;
  /** 묶음 사이 쉬는 시간(ms). 테스트에서는 0 */
  pauseMs?: number;
}

/** 제목들을 50개씩 묶어 조회한다. 결과는 요청 제목 → URL 또는 null. */
export async function queryImageUrls(titles: readonly string[], opts: QueryOptions = {}): Promise<Map<string, string | null>> {
  const doFetch: FetchLike = opts.fetch ?? ((url, init) => fetch(url, init));
  const pauseMs = opts.pauseMs ?? 500;
  const unique = [...new Set(titles)];
  const out = new Map<string, string | null>();
  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    if (i > 0 && pauseMs > 0) await new Promise((r) => setTimeout(r, pauseMs));
    const batch = unique.slice(i, i + BATCH_SIZE);
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      prop: 'imageinfo',
      iiprop: 'url',
      redirects: '1',
      titles: batch.join('|'),
    });
    const res = await doFetch(`${WIKI_API_URL}?${params}`, { headers: { 'User-Agent': USER_AGENT } });
    if (!res.ok) throw new Error(`아이콘 조회 실패: HTTP ${res.status}`);
    // Cloudflare 확인 페이지 같은 HTML이 200으로 올 수 있다 (fetch-wiki.ts와 같은 처리).
    const text = await res.text();
    let json: ImageInfoResponse;
    try {
      json = JSON.parse(text) as ImageInfoResponse;
    } catch {
      throw new Error(`아이콘 조회 실패: 응답이 JSON이 아니다 (앞부분: ${JSON.stringify(text.slice(0, 80))})`);
    }
    if (json.error) throw new Error(`아이콘 조회 실패: ${json.error.code ?? ''} ${json.error.info ?? ''}`.trim());
    // 50개·URL 하나씩이면 이어받기가 생기지 않는다. 생기면 일부가 빠진 응답이라 멈춘다.
    if (json.continue !== undefined) throw new Error(`아이콘 조회 응답에 continue가 있다: ${JSON.stringify(json.continue)}`);
    for (const [t, url] of resolveImageInfo(batch, json)) out.set(t, url);
  }
  return out;
}

// 아래 두 개는 parse-wiki.ts와 같은 규칙이다 (그 파일은 T2 범위라 export하지 않고 맞춰 둔다).
// 키 해석이 파서와 달라지면 강화판 imgname이 기본 기프트와 안 맞는다. 테스트가 둘을 대조한다.
const ENTRY_RE = /^\["((?:[^"\\]|\\.)*)"\]\s*=\s*\{(.*)\},?$/;
function unescapeLua(s: string): string {
  return s.replace(/\\(.)/g, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c));
}

/**
 * 강화판(`X+`, `X++`)에만 있는 imgname을 기본 키별로 모은다 (키는 normalizeKey(기본 키)).
 * 파서는 강화판을 버려서 이 값이 WikiGift에 없다. 기본 이름으로 못 찾을 때만 대안으로 쓴다.
 */
export function collectEnhancedImgnames(raw: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const line of raw.split(/\r?\n/)) {
    const m = ENTRY_RE.exec(line.trim());
    if (!m || !/\+$/.test(m[1]!)) continue;
    const imgname = parseFields(m[2]!).imgname;
    if (imgname === undefined) continue;
    const base = normalizeKey(unescapeLua(m[1]!).replace(/\++$/, ''));
    const list = out.get(base) ?? [];
    if (!list.includes(imgname)) list.push(imgname);
    out.set(base, list);
  }
  return out;
}

/** 한 기프트의 아이콘 파일 이름 후보. 첫째가 기본(imgname ?? 이름), 나머지는 강화판 imgname */
export function iconNameCandidates(gift: WikiGift, enhanced: Map<string, string[]>): string[] {
  const primary = gift.imgname ?? gift.nameEn;
  const alts = (enhanced.get(normalizeKey(gift.wikiKey)) ?? []).filter((n) => n !== primary);
  return [primary, ...alts];
}

export interface IconLookup {
  icons: Record<string, IconEntry>;
  /** 기본 이름으로 못 찾고 강화판 imgname으로 찾은 것 */
  fallbackUsed: { wikiKey: string; tried: string; used: string }[];
  /** 끝내 못 찾은 wikiKey */
  missing: string[];
}

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 1차로 기본 이름을 조회하고, 못 찾은 것만 2차로 강화판 imgname을 조회한다. */
export async function lookupIcons(gifts: readonly WikiGift[], enhanced: Map<string, string[]>, opts: QueryOptions = {}): Promise<IconLookup> {
  const cands = new Map(gifts.map((g) => [g.wikiKey, iconNameCandidates(g, enhanced).map(iconTitle)]));
  const first = await queryImageUrls([...cands.values()].map((c) => c[0]!), opts);

  const retry = gifts.filter((g) => first.get(cands.get(g.wikiKey)![0]!) === null && cands.get(g.wikiKey)!.length > 1);
  const second = await queryImageUrls(retry.flatMap((g) => cands.get(g.wikiKey)!.slice(1)), opts);

  const icons: Record<string, IconEntry> = {};
  const fallbackUsed: IconLookup['fallbackUsed'] = [];
  const missing: string[] = [];
  for (const g of [...gifts].sort((a, b) => byCodeUnit(a.wikiKey, b.wikiKey))) {
    const [primary, ...alts] = cands.get(g.wikiKey)!;
    let entry: IconEntry = { title: primary!, url: first.get(primary!) ?? null };
    if (entry.url === null) {
      for (const alt of alts) {
        const url = second.get(alt) ?? null;
        if (url !== null) {
          entry = { title: alt, url };
          fallbackUsed.push({ wikiKey: g.wikiKey, tried: primary!, used: alt });
          break;
        }
      }
    }
    if (entry.url === null) missing.push(g.wikiKey);
    icons[g.wikiKey] = entry;
  }
  return { icons, fallbackUsed, missing };
}

/** 같은 입력이면 같은 바이트 (2칸 들여쓰기, LF, 끝 줄바꿈) */
export function serializeIconSnapshot(s: IconSnapshot): string {
  return JSON.stringify(s, null, 2) + '\n';
}

async function main(): Promise<void> {
  const wikiFile = process.argv[2] ?? (await latestWikiSnapshot());
  const raw = await readFile(wikiFile, 'utf8');
  const { gifts } = parseWikiEgoGift(raw);
  const { icons, fallbackUsed, missing } = await lookupIcons(gifts, collectEnhancedImgnames(raw));

  const fetchedAt = dateStamp();
  const out = join(RAW_DIR, `icons-${fetchedAt}.json`);
  await writeFile(out, serializeIconSnapshot({ wikiSnapshot: basename(wikiFile), wikiSha256: wikiContentHash(raw), fetchedAt, icons }));
  console.log(`저장: ${out} (기프트 ${gifts.length}개, 아이콘 ${gifts.length - missing.length}개)`);
  if (fallbackUsed.length > 0) {
    console.log(`강화판 imgname으로 찾은 것 ${fallbackUsed.length}개:`);
    for (const f of fallbackUsed) console.log(`  ${f.wikiKey}: ${f.tried} → ${f.used}`);
  }
  if (missing.length > 0) console.warn(`아이콘 없음 ${missing.length}개 (icon: null): ${missing.join(', ')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
