// `npm run puzzles:check` — 퍼즐 검증기 CLI (T5, D-012).
//   npm run puzzles:check                       puzzles/*.json 전부 검사
//   npm run puzzles:check -- --stamp <파일>      규칙 1~6을 통과하면 verifiedAt·snapshot을 써 넣는다
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSnapshot, validatePuzzle } from '../src/puzzle/validate.ts';
import type { GiftData, Puzzle } from '../src/types.ts';

export interface CheckOptions {
  puzzlesDir: string;
  giftsPath: string;
  /** 스냅샷을 찍을 퍼즐 파일. 없으면 puzzles/*.json 전부를 검사한다. */
  stamp?: string;
  /** 스냅샷 날짜(YYYY-MM-DD). 테스트용. */
  today?: string;
}

const root = fileURLToPath(new URL('..', import.meta.url));
const readText = (path: string): string => readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
const hasBom = (path: string): boolean => readFileSync(path, 'utf8').startsWith('\uFEFF');
/** 로컬 날짜 YYYY-MM-DD (UTC가 아니라 작업자 시계 기준) */
const localDate = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** 종료 코드를 돌려준다. 출력은 log로 낸다. */
export function runCheck(opts: CheckOptions, log: (line: string) => void): number {
  const files = opts.stamp
    ? [resolve(opts.stamp)]
    : existsSync(opts.puzzlesDir)
      ? readdirSync(opts.puzzlesDir).filter((f) => f.endsWith('.json')).sort().map((f) => join(opts.puzzlesDir, f))
      : [];
  if (files.length === 0) {
    log('검사할 퍼즐 없음');
    return 0;
  }

  if (!existsSync(opts.giftsPath)) {
    log(`기프트 데이터가 없다: ${opts.giftsPath}`);
    log('먼저 npm run data:build로 만든다.');
    return 1;
  }
  let gifts: GiftData['gifts'];
  try {
    const data = JSON.parse(readText(opts.giftsPath)) as Partial<GiftData>;
    if (!Array.isArray(data.gifts)) throw new Error('gifts 배열이 없다');
    gifts = data.gifts;
  } catch (e) {
    log(`기프트 데이터를 읽지 못했다: ${opts.giftsPath} (${(e as Error).message})`);
    return 1;
  }

  let failed = 0;
  const ids = new Map<string, string>();
  const nos = new Map<number, string>();
  for (const file of files) {
    const name = basename(file);
    const problems: string[] = [];
    let raw: string;
    let puzzle: Puzzle | undefined;
    try {
      raw = readText(file);
      puzzle = JSON.parse(raw) as Puzzle;
      if (typeof puzzle !== 'object' || puzzle === null || Array.isArray(puzzle)) throw new Error('최상위가 객체가 아니다');
    } catch (e) {
      log(`${name}: 실패 — 읽지 못했다 (${(e as Error).message})`);
      failed++;
      continue;
    }

    const slug = name.replace(/\.json$/, '');
    if (puzzle.id !== slug) problems.push(`[구조] id '${String(puzzle.id)}'가 파일 이름 '${slug}'과 다르다.`);
    if (!opts.stamp) {
      const dupId = ids.get(puzzle.id);
      if (dupId !== undefined) problems.push(`[구조] id '${puzzle.id}'가 ${dupId}와 겹친다.`);
      const dupNo = nos.get(puzzle.no);
      if (dupNo !== undefined) problems.push(`[구조] no ${puzzle.no}가 ${dupNo}와 겹친다.`);
      ids.set(puzzle.id, name);
      nos.set(puzzle.no, name);
    }

    let result: ReturnType<typeof validatePuzzle>;
    try {
      result = validatePuzzle(puzzle, gifts);
    } catch (e) {
      log(`${name}: 실패 — 검증 중 오류 (${(e as Error).message})`);
      failed++;
      continue;
    }
    for (const e of result.errors) problems.push(`[규칙 ${e.rule}] ${e.message}`);
    const stampable = problems.every((p) => p.startsWith('[규칙 7]')) && result.rules1to6Ok;

    if (opts.stamp) {
      if (!stampable || !result.resolved) {
        log(`${name}: 스냅샷을 찍지 않았다 — 규칙 1~6을 통과하지 못했다`);
        for (const p of problems.filter((p) => !p.startsWith('[규칙 7]'))) log(`  ${p}`);
        failed++;
        continue;
      }
      const obj = JSON.parse(raw) as Record<string, unknown>;
      obj.verifiedAt = opts.today ?? localDate();
      obj.snapshot = makeSnapshot(result.resolved.flat());
      const crlf = raw.includes('\r\n');
      const indent = /^([ \t]+)"/m.exec(raw)?.[1] ?? '  ';
      let text = JSON.stringify(obj, null, indent) + (/\n$/.test(raw) ? '\n' : '');
      if (crlf) text = text.replace(/\n/g, '\r\n');
      writeFileSync(file, (hasBom(file) ? '\uFEFF' : '') + text);
      log(`${name}: 스냅샷을 찍었다 (verifiedAt ${String(obj.verifiedAt)}, 기프트 ${result.resolved.flat().length}개)`);
      for (const w of result.warnings) log(`  경고: ${w}`);
      continue;
    }

    if (problems.length > 0) {
      failed++;
      log(`${name}: 실패`);
      for (const p of problems) log(`  ${p}`);
    } else {
      log(`${name}: 통과`);
    }
    for (const w of result.warnings) log(`  경고: ${w}`);
  }

  if (opts.stamp) return failed > 0 ? 1 : 0;
  log(`퍼즐 ${files.length}개 검사: 통과 ${files.length - failed}, 실패 ${failed}`);
  return failed > 0 ? 1 : 0;
}

function main(argv: string[]): number {
  let stamp: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--stamp' && argv[i + 1] !== undefined) stamp = argv[++i];
    else {
      console.error(`알 수 없는 인자: ${argv[i]}\n사용법: npm run puzzles:check [-- --stamp puzzles/<파일>.json]`);
      return 1;
    }
  }
  return runCheck({ puzzlesDir: join(root, 'puzzles'), giftsPath: join(root, 'src/data/gifts.json'), stamp }, (l) => console.log(l));
}

// 직접 실행했을 때만 돈다. 심볼릭 링크·드라이브 문자 대소문자 차이에 흔들리지 않게 실제 경로로 비교한다.
function isDirectRun(): boolean {
  if (!process.argv[1]) return false;
  try {
    return realpathSync.native(resolve(process.argv[1])) === realpathSync.native(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isDirectRun()) process.exit(main(process.argv.slice(2)));
