// LocalizeLimbusCompany의 기프트·테마팩 텍스트를 받아 추출본을 만든다 (T3, D-013).
//
// 실행: npx tsx scripts/fetch-localize.ts [커밋해시]
//   - 커밋해시를 주면 그 커밋(40자 전체 해시)을 받는다. 안 주면 기본 브랜치 최신.
//   - 원본은 data/cache/localize/ (git 무시)에만 둔다. 커밋하지 않는다.
//   - 커밋 대상은 data/raw/localize-<커밋해시>.json 하나다.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  buildGiftNames,
  buildThemePacks,
  parseLocalizeJson,
  type GiftName,
  type LocalizeFile,
} from './names.ts';

const REPO_URL = 'https://github.com/LocalizeLimbusCompany/LocalizeLimbusCompany.git';
const SPARSE_PATTERNS = ['/KR/EGOgift*.json', '/EN/EGOgift*.json', '/KR/MirrorDungeonTheme-*.json'];

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CACHE_DIR = join(ROOT, 'data', 'cache', 'localize');
const RAW_DIR = join(ROOT, 'data', 'raw');

/** data/raw/localize-<커밋해시>.json의 내용 (D-013). 커밋 해시는 파일 이름에 있다. */
export interface LocalizeExtract {
  gifts: GiftName[];
  /** 테마팩 id(문자열) → 한국어 이름. 값은 클라이언트 텍스트 그대로(앞뒤 공백 포함)다. */
  themePacks: Record<string, string>;
}

function git(args: string[], cwd: string = CACHE_DIR): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
}

/** 저장소를 sparse로 받아 data/cache/localize/에 체크아웃하고 커밋 해시를 돌려준다. 여러 번 실행해도 된다. */
function syncCache(commit: string | undefined): string {
  if (!existsSync(join(CACHE_DIR, '.git'))) {
    mkdirSync(CACHE_DIR, { recursive: true });
    git(['init', '--quiet'], CACHE_DIR);
    git(['remote', 'add', 'origin', REPO_URL]);
    // 파일 내용은 필요한 것만 on-demand로 받는다.
    git(['config', 'remote.origin.promisor', 'true']);
    git(['config', 'remote.origin.partialclonefilter', 'blob:none']);
  }
  git(['sparse-checkout', 'set', '--no-cone', ...SPARSE_PATTERNS]);
  git(['fetch', '--depth', '1', '--filter=blob:none', 'origin', commit ?? 'HEAD']);
  git(['checkout', '--quiet', '--force', 'FETCH_HEAD']);
  return git(['rev-parse', 'HEAD']);
}

function readLangFiles(lang: 'KR' | 'EN'): LocalizeFile[] {
  const dir = join(CACHE_DIR, lang);
  return readdirSync(dir)
    // Windows는 대소문자를 가리지 않아 EgoGiftCategory.json도 체크아웃된다. 정확한 접두사만 읽는다.
    .filter((f) => f.startsWith('EGOgift') && f.endsWith('.json'))
    .map((file) => ({ lang, file, dataList: parseLocalizeJson(readFileSync(join(dir, file), 'utf8')) }));
}

function readThemeEntries() {
  const dir = join(CACHE_DIR, 'KR');
  return readdirSync(dir)
    .filter((f) => f.startsWith('MirrorDungeonTheme-') && f.endsWith('.json'))
    .sort()
    .flatMap((f) => parseLocalizeJson(readFileSync(join(dir, f), 'utf8')));
}

/** 같은 입력이면 같은 바이트가 나온다 (2칸 들여쓰기, LF, BOM 없음, 끝에 줄바꿈). */
export function serializeExtract(extract: LocalizeExtract): string {
  return JSON.stringify(extract, null, 2) + '\n';
}

function main(): void {
  const commitArg = process.argv[2];
  if (commitArg !== undefined && !/^[0-9a-f]{40}$/.test(commitArg)) {
    throw new Error('커밋해시는 소문자 40자 전체 해시로 준다.');
  }

  const hash = syncCache(commitArg);
  const { gifts, missingKo, missingEn, warnings } = buildGiftNames([...readLangFiles('KR'), ...readLangFiles('EN')]);
  const themePacks = buildThemePacks(readThemeEntries());

  for (const w of warnings) console.warn(`경고: ${w}`);
  if (missingKo.length > 0) console.warn(`한국어 텍스트가 없어 뺀 ID ${missingKo.length}개: ${missingKo.join(', ')}`);
  if (missingEn.length > 0) console.warn(`영어 텍스트가 없어 뺀 ID ${missingEn.length}개: ${missingEn.join(', ')}`);

  mkdirSync(RAW_DIR, { recursive: true });
  const outName = `localize-${hash}.json`;
  for (const f of readdirSync(RAW_DIR)) {
    // 추출본은 하나만 둔다 (D-013). 이전 커밋의 추출본은 지운다.
    if (/^localize-[0-9a-f]+\.json$/.test(f) && f !== outName) {
      unlinkSync(join(RAW_DIR, f));
      console.log(`이전 추출본 삭제: ${f}`);
    }
  }
  writeFileSync(join(RAW_DIR, outName), serializeExtract({ gifts, themePacks }));
  console.log(`data/raw/${outName}: 기프트 ${gifts.length}개, 테마팩 ${Object.keys(themePacks).length}개`);
}

// 테스트가 import해도 실행되지 않게 한다.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
