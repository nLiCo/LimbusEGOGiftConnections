import type { SavedState, SetProgress } from '../types.ts';
import { freshProgress } from './progress.ts';
import type { ResolvedPuzzle } from './resolve.ts';

/** 저장 키 (D-009). 프로토타입의 v1 키와 구조가 달라 읽지 않는다. */
export const STORAGE_KEY = 'limbus-gift-connections-v2';

export function initialState(puzzles: ResolvedPuzzle[], random: () => number = Math.random): SavedState {
  const sets: Record<string, SetProgress> = {};
  for (const rp of puzzles) sets[rp.puzzle.id] = freshProgress(rp, random);
  return { v: 2, cur: puzzles[0]?.puzzle.id ?? '', sets };
}

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);
const isGroupIndexList = (x: unknown): x is number[] => Array.isArray(x) && x.every((n) => isInt(n) && n >= 0 && n <= 3);

/** 저장된 진행이 이 퍼즐에 맞는 모양이고 해시가 같으면 true */
function validProgress(rp: ResolvedPuzzle, s: unknown): s is SetProgress {
  if (typeof s !== 'object' || s === null) return false;
  const p = s as Partial<SetProgress>;
  if (p.hash !== rp.hash || typeof p.done !== 'boolean') return false;
  if (!isInt(p.mistakes) || p.mistakes < 0 || p.mistakes > 4) return false;
  if (!isGroupIndexList(p.solved) || !isGroupIndexList(p.missed)) return false;
  // hint는 나중에 생긴 선택 필드다. 없으면 힌트를 안 쓴 것이고, 있는데 0~3 정수가 아니면 모양이 틀린 것으로 본다 (D-030)
  if ('hint' in p && !isGroupIndexList([p.hint])) return false;
  if (!Array.isArray(p.order) || !p.order.every((id) => isInt(id) && rp.byId.has(id)) || new Set(p.order).size !== p.order.length) return false;
  if (!p.done && p.order.length !== 16 - 4 * p.solved.length) return false;
  if (!p.done && p.order.some((id) => p.solved!.includes(rp.groupOf.get(id)!))) return false;
  return Array.isArray(p.guesses) && p.guesses.every(
    (g) => typeof g === 'object' && g !== null && typeof g.k === 'string' && Array.isArray(g.g) && g.g.length === 4 && isGroupIndexList(g.g));
}

/**
 * localStorage 원문을 현재 퍼즐 목록에 맞춘 상태로 바꾼다. 저장본에서 살리는 것은
 * 해시가 같고 모양이 맞는 세트뿐이고, 나머지는 그 세트만 새로 시작한다 (D-009).
 * 현재 목록에 없는 세트의 저장본은 지우지 않고 들고 간다.
 */
export function parseState(raw: string | null, puzzles: ResolvedPuzzle[], random: () => number = Math.random): SavedState {
  const state = initialState(puzzles, random);
  let saved: unknown;
  try { saved = raw === null ? null : JSON.parse(raw); } catch { return state; }
  if (typeof saved !== 'object' || saved === null) return state;
  const sv = saved as Partial<SavedState>;
  if (sv.v !== 2 || typeof sv.sets !== 'object' || sv.sets === null) return state;
  for (const rp of puzzles) {
    const s = (sv.sets as Record<string, unknown>)[rp.puzzle.id];
    if (validProgress(rp, s)) state.sets[rp.puzzle.id] = s;
  }
  // 현재 목록에 없는 세트(삭제됐거나 데이터 문제로 건너뛴 세트)의 저장본은 그대로 들고 간다.
  // 그 세트가 돌아오면 해시로 다시 검증한다.
  for (const [id, s] of Object.entries(sv.sets)) {
    if (!(id in state.sets)) state.sets[id] = s as SetProgress;
  }
  if (typeof sv.cur === 'string' && puzzles.some((rp) => rp.puzzle.id === sv.cur)) state.cur = sv.cur;
  return state;
}

export function readState(storage: Pick<Storage, 'getItem'> | null, puzzles: ResolvedPuzzle[], random?: () => number): SavedState {
  let raw: string | null = null;
  try { raw = storage?.getItem(STORAGE_KEY) ?? null; } catch { /* 저장소를 못 읽으면 처음부터 */ }
  return parseState(raw, puzzles, random);
}

export function writeState(storage: Pick<Storage, 'setItem'> | null, state: SavedState): void {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* 저장 실패는 게임을 막지 않는다 */ }
}
