// 테마팩·융합 출처 원본을 받아 data/raw/에 스냅샷으로 저장한다 (T12, D-023). 구조는 docs/DATA.md 6절.
// 실행: npx tsx scripts/fetch-sources.ts   (npm run data:fetch의 마지막 단계)
//
// 저장하는 것:
//   data/raw/wiki-egogiftlist-<YYYY-MM-DD>.lua   위키 Module:EgoGiftList/data 원문 (융합 레시피)
//   data/raw/wiki-themepacks-<YYYY-MM-DD>.json   ThemePackInfo 틀을 쓰는 문서마다 그 틀 원문 (고유 기프트)
//   data/raw/themepacks-en-<커밋해시>.json        클라이언트 EN/MirrorDungeonTheme-*.json의 id → 영어 이름
//
// 영어 테마팩 이름은 data/raw/의 로컬라이즈 추출본(localize-<커밋해시>.json)과 같은 커밋에서 받는다.
// 그래서 fetch-localize.ts 다음에 돌린다. 요청에는 개인 정보를 넣지 않는다.
import { readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WIKI_API_URL } from './fetch-icons.ts';
import { dateStamp } from './fetch-wiki.ts';
import { parseLocalizeJson } from './names.ts';
import { extractThemePackInfo, type ThemePackSnapshot } from './parse-sources.ts';

export const WIKI_EGOGIFTLIST_URL = 'https://limbuscompany.wiki.gg/wiki/Module:EgoGiftList/data?action=raw';
/** 이 틀을 쓰는 본문 문서를 테마팩 문서로 본다 */
export const THEMEPACK_TEMPLATE = 'Template:ThemePackInfo';
const LOCALIZE_REPO = 'LocalizeLimbusCompany/LocalizeLimbusCompany';
const USER_AGENT = 'limbus-gift-connections-data-script';
const BATCH_SIZE = 50;

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const RAW_DIR = join(ROOT, 'data', 'raw');

type FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const defaultFetch: FetchLike = (url, init) => fetch(url, init);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function getText(url: string, doFetch: FetchLike, headers: Record<string, string> = {}): Promise<string> {
  const res = await doFetch(url, { headers: { 'User-Agent': USER_AGENT, ...headers } });
  if (!res.ok) throw new Error(`받기 실패: HTTP ${res.status} ${url}`);
  return res.text();
}

async function getJson<T>(url: string, doFetch: FetchLike, headers: Record<string, string> = {}): Promise<T> {
  const text = await getText(url, doFetch, headers);
  try {
    return JSON.parse(text) as T;
  } catch {
    // Cloudflare 확인 페이지 같은 HTML이 200으로 올 수 있다
    throw new Error(`응답이 JSON이 아니다 (${url}, 앞부분: ${JSON.stringify(text.slice(0, 80))})`);
  }
}

// ---- 위키 ----

export async function fetchEgoGiftList(doFetch: FetchLike = defaultFetch): Promise<string> {
  const text = await getText(WIKI_EGOGIFTLIST_URL, doFetch);
  if (!/^\s*local p = \{\}/.test(text) || !text.includes('p.ThemedGifts')) {
    throw new Error(`Module:EgoGiftList/data 형식이 아니다 (앞부분: ${JSON.stringify(text.slice(0, 80))})`);
  }
  return text;
}

interface ApiResponse {
  error?: { code?: string; info?: string };
  continue?: Record<string, string>;
  query?: {
    embeddedin?: { ns: number; title: string }[];
    pages?: { title: string; missing?: boolean; revisions?: { slots?: { main?: { content?: string } } }[] }[];
  };
}

async function api(params: Record<string, string>, doFetch: FetchLike): Promise<ApiResponse> {
  const q = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  const json = await getJson<ApiResponse>(`${WIKI_API_URL}?${q}`, doFetch);
  if (json.error) throw new Error(`위키 api 오류: ${json.error.code ?? ''} ${json.error.info ?? ''}`.trim());
  return json;
}

/** ThemePackInfo 틀을 쓰는 본문(ns 0) 문서 제목. 이어받기를 따라간다. */
export async function listThemePackTitles(doFetch: FetchLike = defaultFetch): Promise<string[]> {
  const titles: string[] = [];
  let cont: Record<string, string> = {};
  for (;;) {
    const res = await api({ action: 'query', list: 'embeddedin', eititle: THEMEPACK_TEMPLATE, einamespace: '0', eilimit: '500', ...cont }, doFetch);
    titles.push(...(res.query?.embeddedin ?? []).map((p) => p.title));
    if (!res.continue) break;
    cont = res.continue;
  }
  return [...new Set(titles)].sort();
}

/** 문서들의 최신 원문을 50개씩 받는다. 반환은 위키가 돌려준 제목 → 원문 */
export async function fetchPageContents(titles: readonly string[], doFetch: FetchLike = defaultFetch, pauseMs = 500): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < titles.length; i += BATCH_SIZE) {
    if (i > 0 && pauseMs > 0) await sleep(pauseMs);
    const batch = titles.slice(i, i + BATCH_SIZE);
    const res = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: batch.join('|') }, doFetch);
    // 응답 크기 한도로 일부 문서 원문이 빠지면 continue가 온다. 빠진 채로 저장하지 않는다.
    if (res.continue) throw new Error(`문서 원문 응답에 continue가 있다: ${JSON.stringify(res.continue)}`);
    for (const p of res.query?.pages ?? []) {
      const content = p.revisions?.[0]?.slots?.main?.content;
      if (p.missing || content === undefined) throw new Error(`문서 원문을 받지 못했다: ${p.title}`);
      out.set(p.title, content);
    }
  }
  if (out.size !== titles.length) throw new Error(`문서 ${titles.length}개를 요청했는데 ${out.size}개가 왔다`);
  return out;
}

export function buildThemePackSnapshot(contents: Map<string, string>, fetchedAt: string): ThemePackSnapshot {
  const pages: Record<string, string | null> = {};
  for (const title of [...contents.keys()].sort()) pages[title] = extractThemePackInfo(contents.get(title)!) ?? null;
  return { listedBy: `embeddedin:${THEMEPACK_TEMPLATE}`, fetchedAt, pages };
}

// ---- 클라이언트 영어 테마팩 이름 ----

interface GitTree {
  truncated?: boolean;
  tree: { path: string; type: string; sha: string }[];
}

/** data/raw/의 로컬라이즈 추출본 커밋 해시 (D-016: 추출본은 하나) */
export function localizeCommit(rawDir: string): string {
  const locs = readdirSync(rawDir).map((f) => /^localize-([0-9a-f]{40})\.json$/.exec(f)?.[1]).filter((h): h is string => h !== undefined);
  if (locs.length !== 1) throw new Error(`${rawDir}에 localize-<커밋해시>.json이 정확히 하나 있어야 한다. 지금 ${locs.length}개. 먼저 fetch-localize.ts를 돌린다.`);
  return locs[0]!;
}

/**
 * 그 커밋의 `EN/MirrorDungeonTheme-*.json`을 받아 id → 영어 이름을 만든다.
 * 값은 파일 그대로(앞뒤 공백 포함)다. 같은 id가 파일 둘에 있으면 파일 이름순으로 앞선 것을 쓰고 경고한다.
 */
export async function fetchThemeNamesEn(commit: string, doFetch: FetchLike = defaultFetch): Promise<{ names: Record<string, string>; files: string[]; warnings: string[] }> {
  const gh = { Accept: 'application/vnd.github+json' };
  const root = await getJson<GitTree>(`https://api.github.com/repos/${LOCALIZE_REPO}/git/trees/${commit}`, doFetch, gh);
  const enDir = root.tree.find((t) => t.path === 'EN' && t.type === 'tree');
  if (!enDir) throw new Error(`커밋 ${commit}에 EN/ 폴더가 없다`);
  const en = await getJson<GitTree>(`https://api.github.com/repos/${LOCALIZE_REPO}/git/trees/${enDir.sha}`, doFetch, gh);
  if (en.truncated) throw new Error('EN/ 폴더 목록이 잘렸다');
  const files = en.tree.filter((t) => t.type === 'blob' && /^MirrorDungeonTheme-[^/]*\.json$/.test(t.path)).map((t) => t.path).sort();
  if (files.length === 0) throw new Error(`커밋 ${commit}의 EN/에 MirrorDungeonTheme-*.json이 없다`);

  const byId = new Map<number, { name: string; file: string }>();
  const warnings: string[] = [];
  for (const f of files) {
    const text = await getText(`https://raw.githubusercontent.com/${LOCALIZE_REPO}/${commit}/EN/${f}`, doFetch);
    for (const e of parseLocalizeJson(text)) {
      const prev = byId.get(e.id);
      if (prev === undefined) byId.set(e.id, { name: e.name, file: f });
      else if (prev.name !== e.name) warnings.push(`테마팩 ${e.id}: ${prev.file} "${prev.name}" / ${f} "${e.name}" → 앞의 것을 쓴다`);
    }
  }
  const names: Record<string, string> = {};
  for (const id of [...byId.keys()].sort((a, b) => a - b)) names[String(id)] = byId.get(id)!.name;
  return { names, files, warnings };
}

/** 같은 입력이면 같은 바이트 (2칸 들여쓰기, LF, 끝 줄바꿈) */
export function serializeJson(v: unknown): string {
  return JSON.stringify(v, null, 2) + '\n';
}

async function main(): Promise<void> {
  const today = dateStamp();

  const lua = await fetchEgoGiftList();
  const luaOut = join(RAW_DIR, `wiki-egogiftlist-${today}.lua`);
  writeFileSync(luaOut, lua, 'utf8');
  console.log(`저장: ${luaOut} (${lua.length}자)`);

  const titles = await listThemePackTitles();
  const contents = await fetchPageContents(titles);
  const snap = buildThemePackSnapshot(contents, today);
  const packOut = join(RAW_DIR, `wiki-themepacks-${today}.json`);
  writeFileSync(packOut, serializeJson(snap));
  const noInfobox = Object.entries(snap.pages).filter(([, v]) => v === null).map(([k]) => k);
  console.log(`저장: ${packOut} (문서 ${titles.length}개${noInfobox.length > 0 ? `, 틀을 못 찾음: ${noInfobox.join(', ')}` : ''})`);

  const commit = localizeCommit(RAW_DIR);
  const { names, files, warnings } = await fetchThemeNamesEn(commit);
  for (const w of warnings) console.warn(`경고: ${w}`);
  const enName = `themepacks-en-${commit}.json`;
  for (const f of readdirSync(RAW_DIR)) {
    // 로컬라이즈 추출본과 같은 커밋 것 하나만 둔다
    if (/^themepacks-en-[0-9a-f]+\.json$/.test(f) && f !== enName) {
      unlinkSync(join(RAW_DIR, f));
      console.log(`이전 영어 테마팩 이름 삭제: ${f}`);
    }
  }
  writeFileSync(join(RAW_DIR, enName), serializeJson(names));
  console.log(`저장: data/raw/${enName} (테마팩 ${Object.keys(names).length}개, ${files.map((f) => `EN/${f}`).join(', ')})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
