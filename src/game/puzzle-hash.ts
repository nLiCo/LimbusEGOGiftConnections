import type { Puzzle } from '../types.ts';

/**
 * 임시 구현. T5가 `src/puzzle/hash.ts`에 같은 시그니처 `puzzleHash(puzzle): string`(동기)을 만든다.
 * T7에서 이 파일을 지우고 import를 T5 쪽으로 바꾼다.
 *
 * D-009: 해시 대상은 groups[i].members(묶음 순서 포함)뿐이다. 라벨·해설·제목은 보지 않는다.
 */
export function puzzleHash(puzzle: Puzzle): string {
  const text = JSON.stringify(puzzle.groups.map((g) => g.members));
  // FNV-1a 32비트
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}
