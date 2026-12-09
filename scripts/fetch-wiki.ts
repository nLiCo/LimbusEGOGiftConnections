// 위키 `Module:EgoGift/data` 원문을 data/raw/wiki-egogift-<YYYY-MM-DD>.lua로 저장한다 (T2).
// 실행: npx tsx scripts/fetch-wiki.ts
// 요청에는 개인 정보를 넣지 않는다. Node 기본 User-Agent로 200이 받아진다 (2026-12-09 확인).
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const WIKI_EGOGIFT_URL = 'https://limbuscompany.wiki.gg/wiki/Module:EgoGift/data?action=raw';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW_DIR = join(ROOT, 'data', 'raw');

/** 로컬 날짜 기준 YYYY-MM-DD */
export function dateStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function fetchWikiEgoGift(): Promise<string> {
  const res = await fetch(WIKI_EGOGIFT_URL);
  if (!res.ok) {
    throw new Error(`위키 모듈을 받지 못했다: HTTP ${res.status}. docs/DATA.md 1절 "접근 제약"의 브라우저 방법을 쓴다.`);
  }
  const text = await res.text();
  // Cloudflare 확인 페이지 같은 HTML이 200으로 올 수 있다. Lua 테이블인지 확인한다.
  if (!text.trimStart().startsWith('return {')) {
    throw new Error(`받은 내용이 Lua 모듈이 아니다 (앞부분: ${JSON.stringify(text.slice(0, 80))})`);
  }
  return text;
}

async function main(): Promise<void> {
  const text = await fetchWikiEgoGift();
  await mkdir(RAW_DIR, { recursive: true });
  const file = join(RAW_DIR, `wiki-egogift-${dateStamp()}.lua`);
  await writeFile(file, text, 'utf8');
  console.log(`저장: ${file} (${text.length}자)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e: unknown) => {
    console.error(e);
    process.exit(1);
  });
}
