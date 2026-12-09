// `npm run data:build` — data/raw/ 스냅샷을 결합해 src/data/gifts.json을 만든다 (T4).
// 네트워크를 쓰지 않는다. 스냅샷이 없으면 먼저 `npm run data:fetch`.
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runBuild } from './build-data.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

try {
  runBuild(join(ROOT, 'data', 'raw'), join(ROOT, 'src', 'data', 'gifts.json'), (line) => console.log(line));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
