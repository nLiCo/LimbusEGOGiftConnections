import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { basePuzzle, fakeGifts, key } from '../src/puzzle/testkit.ts';
import { makeSnapshot } from '../src/puzzle/validate.ts';
import type { GiftData, Puzzle } from '../src/types.ts';
import { runCheck } from './puzzles-check.ts';

let dir: string;
let puzzlesDir: string;
let giftsPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'puzzles-check-'));
  puzzlesDir = join(dir, 'puzzles');
  giftsPath = join(dir, 'gifts.json');
  mkdirSync(puzzlesDir);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const writeGifts = (gifts = fakeGifts()): void => {
  const data: GiftData = { generatedAt: '2026-12-09', sources: [], gifts };
  writeFileSync(giftsPath, JSON.stringify(data));
};
const writePuzzle = (p: object, slug = 'fake-set'): string => {
  const file = join(puzzlesDir, `${slug}.json`);
  writeFileSync(file, JSON.stringify(p, null, 2) + '\n');
  return file;
};
/** 스냅샷까지 찍힌 상태의 기준 퍼즐 */
const stampedPuzzle = (): Puzzle => ({ ...basePuzzle(), verifiedAt: '2026-12-09', snapshot: makeSnapshot(fakeGifts()) });
const run = (extra: { stamp?: string; today?: string } = {}) => {
  const lines: string[] = [];
  const code = runCheck({ puzzlesDir, giftsPath, today: '2026-12-09', ...extra }, (s) => lines.push(s));
  return { code, out: lines.join('\n') };
};

describe('runCheck', () => {
  it('puzzles/가 비어 있으면 "검사할 퍼즐 없음"을 내고 통과한다 (기프트 데이터가 없어도)', () => {
    const r = run();
    expect(r.code).toBe(0);
    expect(r.out).toContain('검사할 퍼즐 없음');
  });

  it('puzzles/ 폴더가 아예 없어도 같다', () => {
    rmSync(puzzlesDir, { recursive: true });
    expect(run().code).toBe(0);
  });

  it('퍼즐이 있는데 기프트 데이터가 없으면 분명한 메시지와 종료 코드 1', () => {
    writePuzzle(basePuzzle());
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain(giftsPath);
    expect(r.out).toContain('data:build');
  });

  it('스냅샷이 없는 퍼즐은 실패하고 --stamp를 안내한다', () => {
    writeGifts();
    writePuzzle(basePuzzle());
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain('규칙 7');
    expect(r.out).toContain('--stamp');
  });

  it('통과하는 퍼즐은 종료 코드 0', () => {
    writeGifts();
    writePuzzle(stampedPuzzle());
    const r = run();
    expect(r.code).toBe(0);
    expect(r.out).toContain('통과');
  });

  it('실패하는 퍼즐은 규칙 번호와 함께 출력하고 종료 코드 1', () => {
    const gifts = fakeGifts();
    gifts[4]!.tier = 'II';
    writeGifts(gifts);
    writePuzzle(basePuzzle());
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain('규칙 4');
  });

  it('한 퍼즐이 모양이 틀려도 나머지를 계속 검사한다', () => {
    writeGifts();
    writeFileSync(join(puzzlesDir, 'a-bad.json'), JSON.stringify({ id: 'a-bad', no: 5, title: 'x', groups: [null, null, null, null] }));
    writePuzzle(stampedPuzzle());
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain('a-bad.json: 실패');
    expect(r.out).toContain('fake-set.json: 통과');
  });

  it('JSON이 깨졌으면 파일 이름과 함께 실패한다', () => {
    writeGifts();
    writeFileSync(join(puzzlesDir, 'broken.json'), '{ nope');
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain('broken.json');
  });

  it('id가 파일 이름과 다르면 실패한다', () => {
    writeGifts();
    writePuzzle({ ...basePuzzle(), id: 'other' });
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain('id');
  });

  it('퍼즐 사이에 id·no가 겹치면 실패한다', () => {
    writeGifts();
    writePuzzle(basePuzzle(), 'fake-set');
    writePuzzle({ ...basePuzzle(), id: 'fake-set-2' }, 'fake-set-2');
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain('no');
  });

  it('경고 A·B가 있어도 실패가 아니면 종료 코드 0 (D-040)', () => {
    const gifts = fakeGifts();
    gifts[4]!.fusionOf = [gifts[12]!.id];
    writeGifts(gifts);
    const p = stampedPuzzle();
    p.groups[3]!.predicate = { strict: { members: [key(12), key(13), key(14), key(15)] } };
    writePuzzle(p);
    const r = run();
    expect(r.code).toBe(0);
    expect(r.out).toContain('fake-set.json: 통과');
    expect(r.out).toContain('  경고: 티어 V 기프트가 정확히 4개이고 묶음 3(티어 V)과 같다');
    expect(r.out).toContain('  경고: 묶음 1(사람이 고른 넷)의 힌트 카드 Fake Gift 4(가짜4)은(는) 묶음 3(티어 V)의 Fake Gift 12(가짜12)을(를) 재료로 만든 융합이다');
    expect(r.out).toContain('통과 1, 실패 0');
  });
});

describe('runCheck --stamp', () => {
  it('규칙 1~6을 통과한 퍼즐에 verifiedAt·snapshot만 써 넣고 나머지 필드와 순서는 그대로 둔다', () => {
    writeGifts();
    const file = writePuzzle(basePuzzle());
    const before = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    const r = run({ stamp: file });
    expect(r.code).toBe(0);
    const after = JSON.parse(readFileSync(file, 'utf8')) as Puzzle & Record<string, unknown>;
    expect(Object.keys(after)).toEqual([...Object.keys(before), 'verifiedAt', 'snapshot']);
    const { verifiedAt, snapshot, ...rest } = after;
    expect(rest).toEqual(before);
    expect(verifiedAt).toBe('2026-12-09');
    expect(Object.keys(snapshot!)).toHaveLength(16);
    expect(snapshot![key(6)]).toEqual({ tier: 'II', keyword: 'tremor', nameKo: '가짜6' });
    expect(readFileSync(file, 'utf8').endsWith('}\n')).toBe(true);
  });

  it('찍은 뒤 검사는 통과하고, 데이터가 바뀌면 실패한다', () => {
    writeGifts();
    const file = writePuzzle(basePuzzle());
    expect(run({ stamp: file }).code).toBe(0);
    expect(run().code).toBe(0);
    const gifts = fakeGifts();
    gifts[6]!.keyword = 'slash';
    writeGifts(gifts);
    const r = run();
    expect(r.code).toBe(1);
    expect(r.out).toContain('규칙 7');
    expect(r.out).toContain('keyword');
  });

  it('이미 verifiedAt·snapshot이 있으면 그 자리에서 갱신한다', () => {
    writeGifts();
    const old = { id: 'fake-set', verifiedAt: '2020-01-01', no: 1, title: '가짜 세트', groups: basePuzzle().groups, snapshot: {} };
    const file = writePuzzle(old);
    // 스냅샷이 비어 있으면 규칙 7로 실패하지만, 규칙 1~6은 통과하므로 다시 찍을 수 있다.
    expect(run({ stamp: file }).code).toBe(0);
    const after = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    expect(Object.keys(after)).toEqual(['id', 'verifiedAt', 'no', 'title', 'groups', 'snapshot']);
    expect(after.verifiedAt).toBe('2026-12-09');
  });

  it('규칙 1~6에 실패하면 파일을 건드리지 않고 종료 코드 1', () => {
    const gifts = fakeGifts();
    gifts[4]!.tier = 'II';
    writeGifts(gifts);
    const file = writePuzzle(basePuzzle());
    const before = readFileSync(file, 'utf8');
    const r = run({ stamp: file });
    expect(r.code).toBe(1);
    expect(readFileSync(file, 'utf8')).toBe(before);
  });

  it('들여쓰기와 CRLF를 유지한다', () => {
    writeGifts();
    const file = join(puzzlesDir, 'fake-set.json');
    writeFileSync(file, JSON.stringify(basePuzzle(), null, '\t').replace(/\n/g, '\r\n') + '\r\n');
    expect(run({ stamp: file }).code).toBe(0);
    const text = readFileSync(file, 'utf8');
    expect(text).toContain('\r\n\t"id"');
    expect(text.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('BOM이 있던 파일은 BOM을 유지한다', () => {
    writeGifts();
    const file = join(puzzlesDir, 'fake-set.json');
    writeFileSync(file, '﻿' + JSON.stringify(basePuzzle(), null, 2) + '\n');
    expect(run({ stamp: file }).code).toBe(0);
    expect(readFileSync(file, 'utf8').startsWith('﻿')).toBe(true);
  });

  it('없는 파일이면 실패한다', () => {
    writeGifts();
    expect(run({ stamp: join(puzzlesDir, 'nope.json') }).code).toBe(1);
  });

});
