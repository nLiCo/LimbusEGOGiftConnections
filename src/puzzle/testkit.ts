// 테스트 전용: 손으로 만든 가짜 기프트 16개와 그 위에서 통과하는 퍼즐.
// 실제 게임 데이터가 아니다. 티어·키워드·죄악 개수가 일부러 4가 되지 않게 맞춰 두었다.
import type { Gift, Keyword, Puzzle, Sin, Tier } from '../types.ts';

const ROWS: [Tier, Keyword, Sin][] = [
  ['I', 'burn', 'wrath'],
  ['II', 'burn', 'wrath'],
  ['II', 'burn', 'lust'],
  ['III', 'burn', 'lust'],
  ['I', 'bleed', 'wrath'],
  ['I', 'bleed', 'sloth'],
  ['II', 'tremor', 'sloth'],
  ['III', 'tremor', 'gluttony'],
  ['IV', 'tremor', 'gluttony'],
  ['IV', 'slash', 'gluttony'],
  ['IV', 'slash', 'gloom'],
  ['EX', 'pierce', 'gloom'],
  ['V', 'pierce', 'pride'],
  ['V', 'none', 'pride'],
  ['V', 'none', 'envy'],
  ['V', 'bleed', 'lust'],
];

export function fakeGifts(): Gift[] {
  return ROWS.map(([tier, keyword, sin], i) => ({
    id: 9000 + i,
    wikiKey: `Fake Gift ${i}`,
    nameKo: i >= 8 && i <= 11 ? `열쇠${i}` : `가짜${i}`,
    nameEn: `Fake ${i}`,
    tier,
    keyword,
    sin,
    section: 'test',
    icon: null,
  }));
}

export const key = (i: number): string => `Fake Gift ${i}`;
const keys = (...idx: number[]): string[] => idx.map(key);

/**
 * 규칙 1~7을 모두 통과하는 기준 퍼즐 (스냅샷 없음).
 * 0 화상 / 1 {4..7} 사람 판단(loose에 함정 8) / 2 이름에 '열쇠' / 3 티어 V
 */
export function basePuzzle(): Puzzle {
  return {
    id: 'fake-set',
    no: 1,
    title: '가짜 세트',
    groups: [
      { level: 0, label: '화상', note: '메모0', members: keys(0, 1, 2, 3), predicate: { strict: { keyword: 'burn' } } },
      {
        level: 1,
        label: '사람이 고른 넷',
        note: '메모1',
        members: keys(4, 5, 6, 7),
        predicate: { strict: { members: keys(4, 5, 6, 7) }, loose: { members: keys(4, 5, 6, 7, 8) } },
      },
      { level: 2, label: '열쇠', note: '메모2', members: keys(8, 9, 10, 11), predicate: { strict: { nameHas: '열쇠' } } },
      { level: 3, label: '티어 V', note: '메모3', members: keys(12, 13, 14, 15), predicate: { strict: { tier: 'V' } } },
    ],
  };
}

export function clone<T>(v: T): T {
  return structuredClone(v);
}
