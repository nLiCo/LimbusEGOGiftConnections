// 번들에 퍼즐에 쓰인 기프트만 넣는 Vite 플러그인 (T7, D-021).
// src/data/gifts.json(약 330KB, descKo 포함)을 통째로 넣지 않고, puzzles/*.json의
// groups[].members가 가리키는 기프트만 골라 descKo를 뺀 배열을 `virtual:puzzle-gifts`로 낸다.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { normalizeKey } from '../src/keys.ts';
import type { Gift, GiftData } from '../src/types.ts';

export const VIRTUAL_ID = 'virtual:puzzle-gifts';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

/**
 * 퍼즐 members(wikiKey)가 가리키는 기프트만 gifts 순서대로 돌려준다. descKo는 뺀다 (D-014).
 * 못 찾은 키는 건너뛴다. 그 퍼즐은 앱이 시작할 때 건너뛰고 (D-018), puzzles:check가 실패로 잡는다.
 */
export function pickPuzzleGifts(puzzles: { groups?: { members?: unknown }[] }[], gifts: Gift[]): Gift[] {
  const wanted = new Set<string>();
  for (const p of puzzles) {
    for (const g of p.groups ?? []) {
      if (!Array.isArray(g.members)) continue;
      for (const m of g.members) if (typeof m === 'string') wanted.add(normalizeKey(m));
    }
  }
  return gifts
    .filter((g) => wanted.has(normalizeKey(g.wikiKey)))
    .map(({ descKo: _descKo, ...rest }) => rest);
}

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, ''));

export function puzzleGiftsPlugin(opts: { root?: string } = {}): Plugin {
  const root = resolve(opts.root ?? process.cwd());
  const puzzlesDir = join(root, 'puzzles');
  const giftsPath = join(root, 'src/data/gifts.json');

  return {
    name: 'puzzle-gifts',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const files = existsSync(puzzlesDir)
        ? readdirSync(puzzlesDir).filter((f) => f.endsWith('.json')).sort().map((f) => join(puzzlesDir, f))
        : [];
      for (const f of [giftsPath, ...files]) this.addWatchFile(f);
      const puzzles = files.map((f) => readJson(f) as { groups?: { members?: unknown }[] });
      const data = readJson(giftsPath) as GiftData;
      return `export default ${JSON.stringify(pickPuzzleGifts(puzzles, data.gifts))};`;
    },
    // 개발 서버에서 퍼즐 파일을 새로 만들거나 지워도 기프트 목록이 따라오게 한다.
    configureServer(server) {
      server.watcher.add(puzzlesDir);
      const onChange = (file: string): void => {
        const f = resolve(file);
        // load와 import.meta.glob이 읽는 것은 puzzles/ 바로 아래 .json뿐이다 (하위·옆 폴더 제외).
        if (f !== giftsPath && !(dirname(f) === puzzlesDir && f.endsWith('.json'))) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', onChange);
      server.watcher.on('unlink', onChange);
      server.watcher.on('change', onChange);
    },
  };
}
