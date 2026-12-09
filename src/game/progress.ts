import type { SetProgress } from '../types.ts';
import { GAME_TITLE, LEVEL_EMOJI } from './labels.ts';
import type { ResolvedPuzzle } from './resolve.ts';

export function shuffle<T>(a: T[], random: () => number = Math.random): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

export function freshProgress(rp: ResolvedPuzzle, random: () => number = Math.random): SetProgress {
  return {
    hash: rp.hash,
    order: shuffle([...rp.byId.keys()], random),
    solved: [],
    missed: [],
    mistakes: 0,
    guesses: [],
    done: false,
  };
}

export type SubmitResult =
  | { kind: 'ignored' }
  | { kind: 'duplicate' }
  | { kind: 'solved' }
  | { kind: 'wrong'; close: boolean; lost: boolean };

export const MAX_MISTAKES = 4;

/** 선택한 Gift.id 4개를 제출한다. s를 직접 고친다. */
export function submitGuess(rp: ResolvedPuzzle, s: SetProgress, sel: number[]): SubmitResult {
  if (s.done || sel.length !== 4 || !sel.every((id) => s.order.includes(id))) return { kind: 'ignored' };
  const k = sel.slice().sort((a, b) => a - b).join(',');
  if (s.guesses.some((g) => g.k === k)) return { kind: 'duplicate' };
  const gs = sel.map((id) => rp.groupOf.get(id)!);
  s.guesses.push({ k, g: gs });
  const cnt = new Map<number, number>();
  for (const g of gs) cnt.set(g, (cnt.get(g) ?? 0) + 1);
  const best = Math.max(...cnt.values());
  if (best === 4) {
    s.solved.push(gs[0]!);
    s.order = s.order.filter((id) => !sel.includes(id));
    if (s.solved.length === 4) s.done = true;
    return { kind: 'solved' };
  }
  s.mistakes++;
  const lost = s.mistakes >= MAX_MISTAKES;
  if (lost) {
    s.done = true;
    s.missed = [0, 1, 2, 3].filter((g) => !s.solved.includes(g));
    s.order = [];
  }
  return { kind: 'wrong', close: best === 3, lost };
}

/**
 * 힌트로 보여 줄 묶음 인덱스. 맞히지 않은 묶음 중 level이 가장 낮은 것, 같으면 groups 순서가 앞선 것 (D-014, D-017).
 * 남은 묶음이 없으면 undefined.
 */
export function hintGroup(rp: ResolvedPuzzle, s: SetProgress): number | undefined {
  let best: number | undefined;
  rp.puzzle.groups.forEach((g, gi) => {
    if (s.solved.includes(gi) || s.missed.includes(gi)) return;
    if (best === undefined || g.level < rp.puzzle.groups[best]!.level) best = gi;
  });
  return best;
}

export type HintResult = { kind: 'ignored' } | { kind: 'used' } | { kind: 'shown'; group: number };

/** 힌트 버튼을 켤지: 끝나지 않았고 남은 묶음이 둘 이상일 때. 하나만 남으면 알려 줄 게 없다 (D-030). */
export function hintAvailable(s: SetProgress): boolean {
  return !s.done && s.solved.length + s.missed.length <= 2;
}

/** 힌트를 쓴다. 세트당 1회, 맞힌 것으로 치지 않고 실수도 늘리지 않는다. s를 직접 고친다. */
export function revealHint(rp: ResolvedPuzzle, s: SetProgress): HintResult {
  if (!hintAvailable(s)) return { kind: 'ignored' };
  if (s.hint !== undefined) return { kind: 'used' };
  const group = hintGroup(rp, s);
  if (group === undefined) return { kind: 'ignored' };
  s.hint = group;
  return { kind: 'shown', group };
}

/** 보드에 힌트로 표시할 Gift.id: 공개한 묶음 members의 처음 두 장 중 아직 보드에 남은 것 */
export function hintIds(rp: ResolvedPuzzle, s: SetProgress): number[] {
  if (s.hint === undefined) return [];
  return rp.groups[s.hint]!.slice(0, 2).map((g) => g.id).filter((id) => s.order.includes(id));
}

export function shareText(rp: ResolvedPuzzle, s: SetProgress): string {
  const lines = s.guesses.map((g) => g.g.map((gi) => LEVEL_EMOJI[rp.puzzle.groups[gi]!.level]).join(''));
  const hint = s.hint === undefined ? '' : ' 💡';
  return `${GAME_TITLE} #${rp.puzzle.no} ${rp.puzzle.title}${hint}\n` + lines.join('\n');
}
