import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KEYWORD_KO } from '../game/labels.ts';
import { resolvePuzzle } from '../game/resolve.ts';
import { SAMPLE_GIFTS, SAMPLE_PUZZLES } from './sample-puzzle.ts';

// prototype/index.html의 세트 데이터: { t, g: [{ l, n, lv, it: [[이름, 티어, 키워드, 아이콘]] }] }
interface ProtoSet { t: string; g: { l: string; n: string; lv: number; it: [string, string, string, string][] }[] }
const html = readFileSync(new URL('../../prototype/index.html', import.meta.url), 'utf8');
const proto: ProtoSet[] = JSON.parse(/const P = (\[.*\]);\r?\n/.exec(html)![1]!);

describe('SAMPLE_PUZZLES가 프로토타입과 같은 내용이다', () => {
  it('세트 3개, 번호 1·2·3', () => {
    expect(SAMPLE_PUZZLES.map((p) => p.no)).toEqual([1, 2, 3]);
    expect(SAMPLE_PUZZLES).toHaveLength(proto.length);
  });
  it.each([0, 1, 2])('세트 %i: 제목·라벨·해설·난이도·기프트 이름·티어·키워드·아이콘', (i) => {
    const rp = resolvePuzzle(SAMPLE_PUZZLES[i]!, SAMPLE_GIFTS);
    const ps = proto[i]!;
    expect(rp.puzzle.title).toBe(ps.t);
    rp.puzzle.groups.forEach((g, gi) => {
      const pg = ps.g[gi]!;
      expect([g.label, g.note, g.level]).toEqual([pg.l, pg.n, pg.lv]);
      expect(rp.groups[gi]!.map((x) => [x.nameKo, x.tier, KEYWORD_KO[x.keyword], x.icon]))
        .toEqual(pg.it.map((t) => [t[0], t[1], t[2], t[3]]));
    });
  });
  it('가짜 값은 가짜로 보인다: id는 음수, 영어 이름·위키 키는 fixture: 접두', () => {
    expect(SAMPLE_GIFTS).toHaveLength(48);
    expect(new Set(SAMPLE_GIFTS.map((g) => g.id)).size).toBe(48);
    for (const g of SAMPLE_GIFTS) {
      expect(g.id).toBeLessThan(0);
      expect(g.wikiKey.startsWith('fixture:')).toBe(true);
      expect(g.nameEn.startsWith('fixture:')).toBe(true);
    }
  });
  it('아이콘은 위키 이미지 URL이다 (D-003)', () => {
    for (const g of SAMPLE_GIFTS) expect(g.icon).toMatch(/^https:\/\/limbuscompany\.wiki\.gg\/images\//);
  });
});
