import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { normalizeKey } from '../src/keys.ts';
import { fakeSet } from '../src/testing/fakes.ts';
import type { Gift, Puzzle } from '../src/types.ts';
import { pickPuzzleGifts, puzzleGiftsPlugin, VIRTUAL_ID } from './vite-puzzle-gifts.ts';

describe('pickPuzzleGifts', () => {
  it('퍼즐 members가 가리키는 기프트만 gifts 순서대로 고르고 descKo를 뺀다', () => {
    const { puzzle, gifts } = fakeSet('a', 1, 10);
    const extra: Gift = { ...gifts[0]!, id: 99, wikiKey: 'Unused', descKo: '안 씀' };
    const withDesc = gifts.map((g) => ({ ...g, descKo: `설명 ${g.id}` }));
    const out = pickPuzzleGifts([puzzle], [extra, ...withDesc]);
    expect(out.map((g) => g.id)).toEqual(gifts.map((g) => g.id));
    for (const g of out) expect(g).not.toHaveProperty('descKo');
  });
  it('wikiKey는 normalizeKey로 비교한다 (둥근 따옴표·대소문자)', () => {
    const { puzzle, gifts } = fakeSet('a', 1, 10);
    const g0 = { ...gifts[0]!, wikiKey: 'Hot ‘n Juicy (MD)' };
    puzzle.groups[0]!.members[0] = "hot 'N juicy (md)";
    expect(pickPuzzleGifts([puzzle], [g0]).map((g) => g.id)).toEqual([g0.id]);
  });
  it('predicate.members(함정 후보)만 있는 기프트와 못 찾은 키는 넣지 않는다', () => {
    const { puzzle, gifts } = fakeSet('a', 1, 10);
    const trap: Gift = { ...gifts[0]!, id: 98, wikiKey: 'Trap' };
    puzzle.groups[0]!.predicate.loose = { members: [...puzzle.groups[0]!.members, 'Trap'] };
    puzzle.groups[1]!.members[0] = 'Missing';
    const out = pickPuzzleGifts([puzzle], [...gifts, trap]);
    expect(out).toHaveLength(15);
    expect(out.some((g) => g.id === 98)).toBe(false);
  });
});

describe('puzzleGiftsPlugin (실제 puzzles/와 gifts.json)', () => {
  const plugin = puzzleGiftsPlugin({ root: fileURLToPath(new URL('..', import.meta.url)) });
  const call = <T>(hook: unknown, ctx: object, ...args: unknown[]): T =>
    (typeof hook === 'function' ? hook : (hook as { handler: Function }).handler).apply(ctx, args) as T;

  const resolved = call<string>(plugin.resolveId, {}, VIRTUAL_ID, undefined, {});
  const watched: string[] = [];
  const code = call<string>(plugin.load, { addWatchFile: (f: string) => watched.push(f) }, resolved);
  const gifts = JSON.parse(code.replace(/^export default /, '').replace(/;$/, '')) as Gift[];

  it(`${VIRTUAL_ID}는 퍼즐 members의 기프트만 담고 descKo가 없다`, () => {
    const puzzlesDir = new URL('../puzzles/', import.meta.url);
    const keys = new Set(
      readdirSync(puzzlesDir).filter((f) => f.endsWith('.json'))
        .flatMap((f) => (JSON.parse(readFileSync(new URL(f, puzzlesDir), 'utf8').replace(/^﻿/, '')) as Puzzle).groups)
        .flatMap((g) => g.members.map(normalizeKey)),
    );
    expect(keys.size).toBeGreaterThanOrEqual(48); // 이관한 세 세트만으로 48개
    expect(gifts.map((g) => normalizeKey(g.wikiKey)).sort()).toEqual([...keys].sort());
    expect(new Set(gifts.map((g) => g.id)).size).toBe(gifts.length);
    expect(code).not.toContain('descKo');
    expect(code.length).toBeLessThan(keys.size * 600); // 기프트당 수백 바이트. gifts.json 전체(약 330KB)가 아니다
    expect(watched.some((f) => f.endsWith('gifts.json'))).toBe(true);
  });

  it('번들의 아이콘은 전부 위키 이미지 URL이다 (D-003, AGENTS.md 규칙 3)', () => {
    for (const g of gifts) expect(g.icon, g.wikiKey).toMatch(/^https:\/\/limbuscompany\.wiki\.gg\/images\//);
  });
});
