import { describe, expect, it } from 'vitest';
import { fakeSet } from '../testing/fakes.ts';
import { resolvePuzzle } from './resolve.ts';
import { freshProgress, shareText, submitGuess } from './progress.ts';

const rp = () => { const s = fakeSet('a', 7, 1, '시험 세트'); return resolvePuzzle(s.puzzle, s.gifts); };
// 가짜 세트: 묶음 g의 카드 id는 g*4+1 .. g*4+4
const ids = (g: number) => [1, 2, 3, 4].map((i) => g * 4 + i);

describe('freshProgress', () => {
  it('16장이 모두 order에 있고 해시가 퍼즐 해시다', () => {
    const p = rp();
    const s = freshProgress(p, () => 0.5);
    expect([...s.order].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(s).toMatchObject({ hash: p.hash, solved: [], missed: [], mistakes: 0, guesses: [], done: false });
  });
});

describe('submitGuess', () => {
  it('정답이면 묶음을 맞힌 것으로 하고 order에서 뺀다', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    expect(submitGuess(p, s, ids(2))).toEqual({ kind: 'solved' });
    expect(s.solved).toEqual([2]);
    expect(s.order).toHaveLength(12);
    expect(s.order.some((id) => ids(2).includes(id))).toBe(false);
    expect(s.mistakes).toBe(0);
  });
  it('네 묶음을 모두 맞히면 done', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    for (const g of [3, 1, 0, 2]) submitGuess(p, s, ids(g));
    expect(s.done).toBe(true);
    expect(s.solved).toEqual([3, 1, 0, 2]);
  });
  it('3장이 같은 묶음이면 하나 차이, 아니면 오답. 둘 다 실수 +1', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    expect(submitGuess(p, s, [1, 2, 3, 5])).toEqual({ kind: 'wrong', close: true, lost: false });
    expect(submitGuess(p, s, [1, 2, 5, 6])).toEqual({ kind: 'wrong', close: false, lost: false });
    expect(s.mistakes).toBe(2);
    expect(s.order).toHaveLength(16);
  });
  it('같은 조합은 순서가 달라도 중복으로 보고 실수를 올리지 않는다', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    submitGuess(p, s, [1, 2, 3, 5]);
    expect(submitGuess(p, s, [5, 3, 2, 1])).toEqual({ kind: 'duplicate' });
    expect(s.mistakes).toBe(1);
    expect(s.guesses).toHaveLength(1);
  });
  it('id 정렬은 숫자 순이다 (10 < 9가 아니다)', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    submitGuess(p, s, [9, 10, 1, 5]);
    expect(s.guesses[0]!.k).toBe('1,5,9,10');
  });
  it('4장이 아니면 무시한다', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    expect(submitGuess(p, s, [1, 2, 3])).toEqual({ kind: 'ignored' });
    expect(s.guesses).toHaveLength(0);
  });
  it('이미 맞혀서 치운 카드가 섞인 제출은 무시한다', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    submitGuess(p, s, ids(1));
    expect(submitGuess(p, s, [1, 2, 3, 5])).toEqual({ kind: 'ignored' });
    expect(s.mistakes).toBe(0);
  });
  it('끝난 세트에는 제출되지 않는다', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    s.done = true;
    expect(submitGuess(p, s, ids(0))).toEqual({ kind: 'ignored' });
  });
  it('실수 4번이면 패배: 남은 묶음을 missed로 공개하고 order를 비운다', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    submitGuess(p, s, ids(1));
    const wrongs = [[1, 2, 3, 9], [1, 2, 9, 10], [1, 3, 9, 13], [2, 10, 14, 4]];
    const results = wrongs.map((w) => submitGuess(p, s, w));
    expect(results.at(-1)).toEqual({ kind: 'wrong', close: false, lost: true });
    expect(s).toMatchObject({ done: true, mistakes: 4, solved: [1], missed: [0, 2, 3], order: [] });
  });
  it('guesses.g에 고른 카드의 묶음 인덱스를 고른 순서대로 남긴다', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    submitGuess(p, s, [9, 1, 2, 3]);
    expect(s.guesses[0]!.g).toEqual([2, 0, 0, 0]);
  });
});

describe('shareText', () => {
  it('번호는 Puzzle.no, 줄마다 제출 하나를 죄악 색 이모지로', () => {
    const p = rp(); const s = freshProgress(p, Math.random);
    submitGuess(p, s, [9, 1, 2, 3]);
    submitGuess(p, s, ids(3));
    expect(shareText(p, s)).toBe('림버스 기프트 커넥션 #7 시험 세트\n🟦🟨🟨🟨\n🟪🟪🟪🟪');
  });
});
