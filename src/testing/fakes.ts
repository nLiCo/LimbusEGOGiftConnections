// 테스트 전용 가짜 데이터. 실제 기프트 값이 아니다.
import type { Gift, Puzzle } from '../types.ts';

export interface FakeSet {
  puzzle: Puzzle;
  gifts: Gift[];
}

/** 묶음 4개 × 기프트 4개짜리 가짜 세트. base로 기프트 id 범위를 나눈다. */
export function fakeSet(id: string, no: number, base: number, title = `세트 ${id}`): FakeSet {
  const gifts: Gift[] = [];
  const groups = [0, 1, 2, 3].map((gi) => {
    const members: string[] = [];
    for (let ii = 0; ii < 4; ii++) {
      const n = base + gi * 4 + ii;
      const wikiKey = `Fake ${id} ${gi}-${ii}`;
      gifts.push({
        id: n,
        wikiKey,
        nameKo: `가짜${n}`,
        nameEn: wikiKey,
        tier: 'II',
        keyword: gi === 0 ? 'none' : 'burn',
        sin: 'wrath',
        section: 'fake',
        icon: `https://example.invalid/${n}.png`,
      });
      members.push(wikiKey);
    }
    return {
      level: gi as 0 | 1 | 2 | 3,
      label: `묶음 ${id}-${gi}`,
      note: `해설 ${id}-${gi}`,
      members,
      predicate: { strict: { members } },
    };
  });
  return { puzzle: { id, no, title, groups }, gifts };
}
