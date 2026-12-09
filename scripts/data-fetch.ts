// `npm run data:fetch` — 원본을 받아 data/raw/에 스냅샷으로 저장한다 (T2·T3·T4·T12).
//   npm run data:fetch                      위키 최신 + 로컬라이즈 기본 브랜치 최신 + 아이콘 + 테마팩·융합 출처
//   npm run data:fetch -- <커밋해시 40자>     로컬라이즈를 그 커밋으로 받는다
//
// 순서: 위키 모듈 → 로컬라이즈 추출본 → 아이콘 URL → 테마팩·융합 출처.
// 아이콘은 방금 받은 위키 스냅샷의 기프트로 조회한다. 출처의 영어 테마팩 이름은 방금 받은 추출본과 같은 커밋에서 받는다.
// 주의: 위키 스냅샷은 같은 날짜면 덮어쓴다. 로컬라이즈 추출본은 하나만 두므로 이전 것을 지운다 (D-016).
// 각 단계는 T2·T3 스크립트를 그대로 자식 프로세스로 돌린다.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function run(script: string, args: string[] = []): void {
  console.log(`\n== ${script} ${args.join(' ')}`.trimEnd());
  execFileSync(process.execPath, ['--import', 'tsx', join(ROOT, 'scripts', script), ...args], {
    cwd: ROOT,
    stdio: 'inherit',
  });
}

const commit = process.argv[2];
// 위키 스냅샷을 덮어쓰기 전에 검사한다. fetch-localize.ts도 검사하지만 그때는 이미 위키를 받은 뒤다.
if (commit !== undefined && !/^[0-9a-f]{40}$/.test(commit)) {
  console.error(`커밋해시는 소문자 40자 전체 해시로 준다 (받은 값: ${commit}). 아무것도 받지 않았다.`);
  console.error('사용법: npm run data:fetch [-- <로컬라이즈 커밋해시 40자>]');
  process.exit(1);
}
try {
  run('fetch-wiki.ts');
  run('fetch-localize.ts', commit ? [commit] : []);
  run('fetch-icons.ts');
  run('fetch-sources.ts');
  console.log('\n받기 끝. 이어서 npm run data:build');
} catch {
  // 자식 프로세스가 이미 오류를 출력했다.
  process.exit(1);
}
