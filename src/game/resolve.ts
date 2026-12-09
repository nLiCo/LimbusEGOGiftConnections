import { normalizeKey } from '../keys.ts';
import type { Gift, Puzzle } from '../types.ts';
import { puzzleHash } from './puzzle-hash.ts';

/** 퍼즐 하나를 Gift에 묶어 둔 것. UI와 진행 로직은 이것만 본다. */
export interface ResolvedPuzzle {
  puzzle: Puzzle;
  hash: string;
  /** 묶음마다 members 순서대로 */
  groups: Gift[][];
  byId: Map<number, Gift>;
  /** Gift.id → 묶음 인덱스 */
  groupOf: Map<number, number>;
}

/**
 * 임시 조회: wikiKey로 Gift를 찾는다 (D-008). T7이 실제 데이터(src/data/gifts.json)와
 * 연결할 때 gifts 인자만 바꾸면 된다.
 */
export function findGift(gifts: Gift[], wikiKey: string): Gift | undefined {
  const k = normalizeKey(wikiKey);
  return gifts.find((g) => normalizeKey(g.wikiKey) === k);
}

/** wikiKey를 못 찾거나 묶음이 4×4가 아니거나 같은 기프트가 겹치면 던진다. 정상 퍼즐은 puzzles:check가 이미 걸러 둔다. */
export function resolvePuzzle(puzzle: Puzzle, gifts: Gift[]): ResolvedPuzzle {
  if (puzzle.groups.length !== 4) throw new Error(`퍼즐 ${puzzle.id}: 묶음이 4개가 아니다`);
  const byId = new Map<number, Gift>();
  const groupOf = new Map<number, number>();
  const groups = puzzle.groups.map((pg, gi) => {
    if (pg.members.length !== 4) throw new Error(`퍼즐 ${puzzle.id}: 묶음 ${gi}의 기프트가 4개가 아니다`);
    return pg.members.map((key) => {
      const gift = findGift(gifts, key);
      if (!gift) throw new Error(`퍼즐 ${puzzle.id}: wikiKey를 찾지 못했다: ${key}`);
      if (byId.has(gift.id)) throw new Error(`퍼즐 ${puzzle.id}: 기프트가 겹친다: ${key}`);
      byId.set(gift.id, gift);
      groupOf.set(gift.id, gi);
      return gift;
    });
  });
  return { puzzle, hash: puzzleHash(puzzle), groups, byId, groupOf };
}
