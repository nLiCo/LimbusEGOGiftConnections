import { describe, expect, it } from 'vitest';
import type { SavedState } from '../types.ts';
import { fakeSet } from '../testing/fakes.ts';
import { resolvePuzzle } from './resolve.ts';
import { freshProgress, revealHint, submitGuess } from './progress.ts';
import { STORAGE_KEY, initialState, parseState } from './storage.ts';

const mk = (id: string, no: number, base: number) => { const s = fakeSet(id, no, base); return resolvePuzzle(s.puzzle, s.gifts); };
const A = () => mk('a', 1, 1);
const B = () => mk('b', 2, 101);
const rnd = () => 0.3;

describe('STORAGE_KEY', () => {
  it('v2 키다', () => expect(STORAGE_KEY).toBe('limbus-gift-connections-v2'));
});

describe('initialState', () => {
  it('첫 세트가 cur이고 모든 세트가 새 진행이다', () => {
    const st = initialState([A(), B()], rnd);
    expect(st.v).toBe(2);
    expect(st.cur).toBe('a');
    expect(Object.keys(st.sets)).toEqual(['a', 'b']);
    expect(st.sets.b!.hash).toBe(B().hash);
  });
});

describe('parseState', () => {
  const saved = (): SavedState => {
    const a = A(); const b = B();
    const st = initialState([a, b], rnd);
    submitGuess(a, st.sets.a!, [1, 2, 3, 4]);
    submitGuess(b, st.sets.b!, [101, 102, 103, 105]);
    st.cur = 'b';
    return st;
  };

  it('저장한 상태를 그대로 복원한다', () => {
    const st = saved();
    expect(parseState(JSON.stringify(st), [A(), B()], rnd)).toEqual(st);
  });
  it('null·깨진 JSON·다른 버전이면 처음 상태', () => {
    const fresh = initialState([A(), B()], rnd);
    expect(parseState(null, [A(), B()], rnd)).toEqual(fresh);
    expect(parseState('{oops', [A(), B()], rnd)).toEqual(fresh);
    expect(parseState(JSON.stringify({ ...saved(), v: 1 }), [A(), B()], rnd)).toEqual(fresh);
    expect(parseState('42', [A(), B()], rnd)).toEqual(fresh);
  });
  it('세트를 추가해도 기존 세트 진행과 cur를 유지한다', () => {
    const st = saved();
    const c = mk('c', 3, 201);
    const out = parseState(JSON.stringify(st), [A(), B(), c], rnd);
    expect(out.sets.a).toEqual(st.sets.a);
    expect(out.sets.b).toEqual(st.sets.b);
    expect(out.sets.c).toEqual(freshProgress(c, rnd));
    expect(out.cur).toBe('b');
  });
  it('퍼즐 members가 바뀐 세트만 초기화한다', () => {
    const st = saved();
    const edited = fakeSet('b', 2, 101);
    [edited.puzzle.groups[0], edited.puzzle.groups[1]] = [edited.puzzle.groups[1]!, edited.puzzle.groups[0]!];
    const out = parseState(JSON.stringify(st), [A(), resolvePuzzle(edited.puzzle, edited.gifts)], rnd);
    expect(out.sets.a).toEqual(st.sets.a);
    expect(out.sets.b!.guesses).toEqual([]);
    expect(out.sets.b!.mistakes).toBe(0);
    expect(out.sets.b!.hash).not.toBe(st.sets.b!.hash);
  });
  it('라벨·해설·제목만 고치면 진행을 유지한다', () => {
    const st = saved();
    const edited = fakeSet('b', 2, 101, '오타 고친 제목');
    edited.puzzle.groups[1]!.label = '고친 라벨';
    const out = parseState(JSON.stringify(st), [A(), resolvePuzzle(edited.puzzle, edited.gifts)], rnd);
    expect(out.sets.b).toEqual(st.sets.b);
  });
  it('없어진 세트를 가리키는 cur는 첫 세트로 바꾼다', () => {
    const out = parseState(JSON.stringify(saved()), [A()], rnd);
    expect(out.cur).toBe('a');
  });
  it('현재 목록에 없는 세트의 저장본은 지우지 않고 그대로 들고 간다', () => {
    const st = saved();
    const out = parseState(JSON.stringify(st), [A()], rnd);
    expect(out.sets.b).toEqual(st.sets.b);
    // 세트가 돌아오면 해시가 같으니 진행이 살아난다
    const back = parseState(JSON.stringify(out), [A(), B()], rnd);
    expect(back.sets.b).toEqual(st.sets.b);
  });
  it('모양이 틀린 진행은 그 세트만 초기화한다', () => {
    const st = saved();
    const broken = JSON.parse(JSON.stringify(st));
    broken.sets.a.order = [1, 2, 'x'];
    broken.sets.b.order = [999, ...st.sets.b!.order.slice(1)]; // 이 세트에 없는 카드
    const out = parseState(JSON.stringify(broken), [A(), B()], rnd);
    expect(out.sets.a!.guesses).toEqual([]);
    expect(out.sets.b!.guesses).toEqual([]);
  });
  it('힌트 기록을 복원한다', () => {
    const st = saved();
    revealHint(A(), st.sets.a!);
    const out = parseState(JSON.stringify(st), [A(), B()], rnd);
    expect(out.sets.a!.hint).toBe(1);
    expect(out.sets.a).toEqual(st.sets.a);
  });
  it('hint 필드가 없는 옛 저장본은 진행을 유지하고 힌트는 안 쓴 상태다', () => {
    const st = saved();
    expect('hint' in st.sets.a!).toBe(false);
    const out = parseState(JSON.stringify(st), [A(), B()], rnd);
    expect(out.sets.a).toEqual(st.sets.a);
    expect(out.sets.a!.hint).toBeUndefined();
  });
  it('hint 값이 0~3 정수가 아니면 그 세트만 초기화한다', () => {
    for (const bad of [4, -1, 1.5, '1', null]) {
      const st = saved();
      const raw = JSON.parse(JSON.stringify(st));
      raw.sets.a.hint = bad;
      const out = parseState(JSON.stringify(raw), [A(), B()], rnd);
      expect(out.sets.a!.guesses, String(bad)).toEqual([]);
      expect('hint' in out.sets.a!).toBe(false);
      expect(out.sets.b).toEqual(st.sets.b);
    }
  });
});
