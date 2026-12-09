import { describe, expect, it } from 'vitest';
import { basePuzzle, clone, key } from './testkit.ts';
import { puzzleHash } from './hash.ts';

describe('puzzleHash', () => {
  it('같은 퍼즐이면 같은 값을 돌려준다', () => {
    expect(puzzleHash(basePuzzle())).toBe(puzzleHash(basePuzzle()));
    expect(puzzleHash(basePuzzle())).toMatch(/^[0-9a-f]{14}$/);
  });

  it('라벨·해설·제목·번호·레벨·판정 규칙·스냅샷을 바꿔도 같다', () => {
    const base = puzzleHash(basePuzzle());
    const p = clone(basePuzzle());
    p.title = '고친 제목';
    p.no = 99;
    p.verifiedAt = '2026-12-09';
    p.snapshot = { [key(0)]: { tier: 'I', keyword: 'burn', nameKo: 'x' } };
    for (const g of p.groups) {
      g.label += ' (오타 수정)';
      g.note += '!';
      g.predicate = { strict: { keyword: 'none' } };
    }
    expect(puzzleHash(p)).toBe(base);
  });

  it('묶음 안 members 순서를 바꾸면 달라진다', () => {
    const p = clone(basePuzzle());
    [p.groups[0]!.members[0], p.groups[0]!.members[1]] = [p.groups[0]!.members[1]!, p.groups[0]!.members[0]!];
    expect(puzzleHash(p)).not.toBe(puzzleHash(basePuzzle()));
  });

  it('묶음 순서를 바꾸면 달라진다', () => {
    const p = clone(basePuzzle());
    p.groups.reverse();
    expect(puzzleHash(p)).not.toBe(puzzleHash(basePuzzle()));
  });

  it('기프트를 바꾸면 달라진다', () => {
    const p = clone(basePuzzle());
    p.groups[3]!.members[3] = key(0);
    expect(puzzleHash(p)).not.toBe(puzzleHash(basePuzzle()));
  });

  it('묶음 경계가 달라지면 달라진다 (이어 붙인 문자열이 같아도)', () => {
    const a = { groups: [{ members: ['ab', 'c'] }, { members: ['d'] }] };
    const b = { groups: [{ members: ['ab'] }, { members: ['c', 'd'] }] };
    expect(puzzleHash(a)).not.toBe(puzzleHash(b));
  });

  it('wikiKey의 대소문자·둥근 따옴표·공백 표기 차이는 같은 값이다 (normalizeKey)', () => {
    const a = { groups: [{ members: ['Rosa’s Gift'] }] };
    const b = { groups: [{ members: [" rosa's gift "] }] };
    expect(puzzleHash(a)).toBe(puzzleHash(b));
  });

  it('고정 값을 낸다 (브라우저와 Node, 이후 버전에서도 저장된 해시와 맞아야 한다)', () => {
    expect(puzzleHash({ groups: [{ members: ['a', 'b'] }, { members: ['c', 'd'] }] })).toBe('055b2d9e1bf336');
  });
});
