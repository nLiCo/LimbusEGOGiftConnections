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

export function shareText(rp: ResolvedPuzzle, s: SetProgress): string {
  const lines = s.guesses.map((g) => g.g.map((gi) => LEVEL_EMOJI[rp.puzzle.groups[gi]!.level]).join(''));
  return `${GAME_TITLE} #${rp.puzzle.no} ${rp.puzzle.title}\n` + lines.join('\n');
}
