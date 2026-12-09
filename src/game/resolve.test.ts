import { describe, expect, it } from 'vitest';
import { fakeSet } from '../testing/fakes.ts';
import { findGift, resolvePuzzle } from './resolve.ts';
import { puzzleHash } from './puzzle-hash.ts';

describe('findGift', () => {
  const { gifts } = fakeSet('a', 1, 1);
  it('wikiKey를 따옴표 정규화·소문자 비교로 찾는다', () => {
    const g = { ...gifts[0]!, wikiKey: 'Hot \u2018n Juicy (MD)' };
    expect(findGift([g], "hot 'N juicy (md)")).toBe(g);
  });
  it('없으면 undefined', () => {
    expect(findGift(gifts, 'nope')).toBeUndefined();
  });
});

describe('resolvePuzzle', () => {
  it('묶음별 기프트와 id → 묶음 인덱스를 만든다', () => {
    const { puzzle, gifts } = fakeSet('a', 1, 10);
    const rp = resolvePuzzle(puzzle, gifts);
    expect(rp.groups.map((g) => g.map((x) => x.id))).toEqual([
      [10, 11, 12, 13], [14, 15, 16, 17], [18, 19, 20, 21], [22, 23, 24, 25],
    ]);
    expect(rp.groupOf.get(14)).toBe(1);
    expect(rp.byId.get(25)?.nameKo).toBe('가짜25');
    expect(rp.hash).toBe(puzzleHash(puzzle));
  });
  it('wikiKey를 못 찾으면 어떤 키인지 알려 주며 던진다', () => {
    const { puzzle, gifts } = fakeSet('a', 1, 10);
    puzzle.groups[2]!.members[1] = 'Missing Key';
    expect(() => resolvePuzzle(puzzle, gifts)).toThrow(/a.*Missing Key/);
  });
  it('묶음이 4개×4장이 아니거나 같은 기프트가 겹치면 던진다', () => {
    const { puzzle, gifts } = fakeSet('a', 1, 10);
    const dup = structuredClone(puzzle);
    dup.groups[1]!.members[0] = dup.groups[0]!.members[0]!;
    expect(() => resolvePuzzle(dup, gifts)).toThrow();
    const short = structuredClone(puzzle);
    short.groups[3]!.members.pop();
    expect(() => resolvePuzzle(short, gifts)).toThrow();
    const few = structuredClone(puzzle);
    few.groups.pop();
    expect(() => resolvePuzzle(few, gifts)).toThrow();
  });
});

describe('puzzleHash (임시 구현)', () => {
  it('members만 본다: 라벨·해설·제목을 고쳐도 같다', () => {
    const { puzzle } = fakeSet('a', 1, 10);
    const edited = structuredClone(puzzle);
    edited.title = '다른 제목';
    edited.groups[0]!.label = '다른 라벨';
    edited.groups[0]!.note = '다른 해설';
    expect(puzzleHash(edited)).toBe(puzzleHash(puzzle));
  });
  it('묶음 순서나 멤버가 바뀌면 달라진다', () => {
    const { puzzle } = fakeSet('a', 1, 10);
    const swapped = structuredClone(puzzle);
    [swapped.groups[0], swapped.groups[1]] = [swapped.groups[1]!, swapped.groups[0]!];
    expect(puzzleHash(swapped)).not.toBe(puzzleHash(puzzle));
    const changed = structuredClone(puzzle);
    changed.groups[3]!.members[3] = 'Other';
    expect(puzzleHash(changed)).not.toBe(puzzleHash(puzzle));
  });
});
