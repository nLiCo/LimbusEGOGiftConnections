// puzzles/*.json + src/data/gifts.json이 prototype/index.html의 세 세트와 같은지 본다 (T7).
// 다른 점은 둘뿐이다: 세트 2 첫 묶음 라벨('상점·보상 기프트'), 묶음 안 카드 순서(힌트용 처음 두 장, D-014).
// 아이콘 URL은 위키 파일 해시가 달라질 수 있어 비교하지 않는다.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KEYWORD_KO } from './game/labels.ts';
import { resolvePuzzle } from './game/resolve.ts';
import { matchesCondition } from './puzzle/validate.ts';
import type { GiftData, Puzzle } from './types.ts';

const read = (rel: string): string => readFileSync(new URL(rel, import.meta.url), 'utf8').replace(/^﻿/, '');
const gifts = (JSON.parse(read('./data/gifts.json')) as GiftData).gifts;
const puzzles = readdirSync(new URL('../puzzles/', import.meta.url))
  .filter((f) => f.endsWith('.json')).sort()
  .map((f) => JSON.parse(read(`../puzzles/${f}`)) as Puzzle);

interface ProtoSet { t: string; g: { l: string; n: string; lv: number; it: [string, string, string, string][] }[] }
const proto: ProtoSet[] = JSON.parse(/const P = (\[.*\]);\r?\n/.exec(read('../prototype/index.html'))![1]!);

// 이관한 세트: 퍼즐 id → [번호, 프로토타입 세트 인덱스]. 새 세트가 추가되거나 파일 순서가 바뀌어도 id로 찾는다.
const MIGRATED: Record<string, [no: number, protoIndex: number]> = {
  '01-gamjeon': [1, 0],
  '02-manggajin': [2, 1],
  '03-pi': [3, 2],
};
const LABEL_CHANGES: Record<string, string> = { '02-manggajin/0': '상점·보상 기프트' }; // 퍼즐 id/묶음 인덱스 → 새 라벨
const byId = (id: string): Puzzle => {
  const p = puzzles.find((x) => x.id === id);
  if (!p) throw new Error(`퍼즐 ${id}가 없다`);
  return p;
};

describe('기존 세 세트 이관 (프로토타입 대조)', () => {
  it.each(Object.entries(MIGRATED))('%s: 번호와 프로토타입 세트 수', (id, [no]) => {
    expect(byId(id).no).toBe(no);
    expect(proto).toHaveLength(Object.keys(MIGRATED).length);
  });

  it.each(Object.entries(MIGRATED))('%s: 제목·라벨·해설·난이도·카드 이름·티어·키워드가 프로토타입과 같다', (id, [, pi]) => {
    const rp = resolvePuzzle(byId(id), gifts);
    const ps = proto[pi]!;
    expect(rp.puzzle.title).toBe(ps.t);
    expect(rp.groups).toHaveLength(ps.g.length);
    rp.puzzle.groups.forEach((g, gi) => {
      const pg = ps.g[gi]!;
      const label = LABEL_CHANGES[`${id}/${gi}`] ?? pg.l;
      expect([g.label, g.note, g.level]).toEqual([label, pg.n, pg.lv]);
      const cards = rp.groups[gi]!.map((x) => [x.nameKo, x.tier, KEYWORD_KO[x.keyword]].join('/')).sort();
      expect(cards).toEqual(pg.it.map((t) => [t[0], t[1], t[2]].join('/')).sort());
    });
  });

  it('바뀐 라벨은 세트 2 첫 묶음 하나다', () => {
    expect(proto[1]!.g[0]!.l).toBe('상점 쇼핑 기프트');
    expect(byId('02-manggajin').groups[0]!.label).toBe('상점·보상 기프트');
  });
});

describe('힌트용 처음 두 장 (D-014, D-022)', () => {
  it('puzzles/에 퍼즐이 있다', () => {
    expect(puzzles.length).toBeGreaterThanOrEqual(Object.keys(MIGRATED).length);
  });

  it.each(puzzles.map((p) => [p.id, p] as const))('%s: 각 묶음의 처음 두 장은 다른 묶음의 조건(엄격·느슨)에 맞지 않는다', (_id, puzzle) => {
    const rp = resolvePuzzle(puzzle, gifts);
    const groups = rp.puzzle.groups;
    groups.forEach((_, gi) => {
      for (const gift of rp.groups[gi]!.slice(0, 2)) {
        groups.forEach((other, oj) => {
          if (oj === gi) return;
          const conds = [other.predicate.strict, other.predicate.loose ?? other.predicate.strict];
          expect(conds.some((c) => matchesCondition(gift, c)), `${gift.nameKo} → 묶음 ${oj}(${other.label})`).toBe(false);
        });
      }
    });
  });
});
