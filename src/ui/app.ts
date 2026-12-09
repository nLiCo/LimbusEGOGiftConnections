import { freshProgress, hintAvailable, hintIds, revealHint, shareText, shuffle, submitGuess } from '../game/progress.ts';
import { resolvePuzzle, type ResolvedPuzzle } from '../game/resolve.ts';
import { readState, writeState } from '../game/storage.ts';
import type { Gift, Puzzle, SavedState } from '../types.ts';
import { pipsHTML, rowHTML, shellHTML, tabsHTML, tileHTML } from './views.ts';

export interface AppOptions {
  puzzles: Puzzle[];
  gifts: Gift[];
  /** 기본은 window.localStorage. null이면 저장하지 않는다. */
  storage?: Storage | null;
  random?: () => number;
}
export interface AppHandle { destroy(): void }

function defaultStorage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

/** prototype/index.html의 게임을 root 안에 그린다. */
export function mount(root: HTMLElement, opts: AppOptions): AppHandle {
  const random = opts.random ?? Math.random;
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage;

  const puzzles: ResolvedPuzzle[] = [];
  for (const p of opts.puzzles) {
    try { puzzles.push(resolvePuzzle(p, opts.gifts)); } catch (e) { console.error('퍼즐을 건너뛴다:', e); }
  }
  if (!puzzles.length) {
    root.innerHTML = '<div class="wrap"><p class="msg">풀 수 있는 퍼즐이 없다.</p></div>';
    return { destroy() {} };
  }

  root.innerHTML = shellHTML();
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>('#' + id)!;

  const state: SavedState = readState(storage, puzzles, random);
  let sel: number[] = [];
  const save = () => writeState(storage, state);
  const cur = () => puzzles.find((rp) => rp.puzzle.id === state.cur)!;
  const prog = () => state.sets[state.cur]!;
  const say = (t: string) => { $('msg').textContent = t; };

  function render() {
    const rp = cur(); const s = prog();
    $('tabs').innerHTML = tabsHTML(puzzles, state);
    const rows = s.solved.map((gi) => rowHTML(rp, s, gi, false)).concat(s.missed.map((gi) => rowHTML(rp, s, gi, true)));
    const hinted = hintIds(rp, s);
    const tiles = s.order.map((id) => tileHTML(rp.byId.get(id)!, sel.includes(id), hinted.includes(id)));
    $('board').innerHTML = rows.join('') + tiles.join('');
    $('pips').innerHTML = pipsHTML(s.mistakes);
    $<HTMLButtonElement>('sub').disabled = s.done || sel.length !== 4;
    $<HTMLButtonElement>('clr').disabled = s.done || !sel.length;
    $<HTMLButtonElement>('shuf').disabled = s.done;
    $<HTMLButtonElement>('hint').disabled = !hintAvailable(s);
    $('end').classList.toggle('on', s.done);
    if (s.done) {
      const win = s.solved.length === 4;
      const usedHint = s.hint !== undefined;
      // 끝 화면에 실수 횟수를 적으므로, 힌트를 쓴 판은 실수 0번이어도 퍼펙트가 아니다 (D-030)
      $('endH').textContent = win ? (s.mistakes || usedHint ? '클리어' : '퍼펙트 클리어') : '파멸';
      $('endP').textContent = win
        ? `실수 ${s.mistakes}번${usedHint ? ', 힌트 1번' : ''}으로 네 묶음을 모두 찾았다.`
        : '실수 4번. 남은 묶음은 점선 띠로 공개했다.';
      $('share').textContent = shareText(rp, s);
      $('next').textContent = puzzles.every((p) => state.sets[p.puzzle.id]!.done) ? '처음 세트로' : '다음 세트';
    }
  }

  function submit() {
    const rp = cur(); const s = prog();
    const picked = sel.slice();
    const r = submitGuess(rp, s, picked);
    if (r.kind === 'ignored') return;
    if (r.kind === 'duplicate') { say('이미 제출한 조합이다.'); return; }
    if (r.kind === 'solved') {
      sel = []; say('');
    } else if (r.lost) {
      sel = []; say('');
    } else {
      say(r.close ? '하나 차이!' : '아니다.');
    }
    render(); save();
    if (r.kind === 'wrong' && !r.lost) {
      for (const id of picked) {
        const el = root.querySelector<HTMLElement>(`.tile[data-id="${id}"]`);
        if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
      }
    }
  }

  const on = <E extends Event>(el: EventTarget, type: string, fn: (e: E) => void, capture = false) => {
    el.addEventListener(type, fn as EventListener, capture);
    return () => el.removeEventListener(type, fn as EventListener, capture);
  };
  const cleanups = [
    on<MouseEvent>($('board'), 'click', (e) => {
      const t = (e.target as Element).closest<HTMLElement>('.tile'); if (!t) return;
      if (prog().done) return;
      const id = Number(t.dataset.id);
      if (sel.includes(id)) sel = sel.filter((x) => x !== id);
      else if (sel.length < 4) sel.push(id);
      say(''); render();
    }),
    on<MouseEvent>($('tabs'), 'click', (e) => {
      const t = (e.target as Element).closest<HTMLButtonElement>('.nav'); if (!t || t.disabled) return;
      const i = puzzles.findIndex((rp) => rp.puzzle.id === state.cur);
      const n = puzzles.length;
      state.cur = puzzles[(i + Number(t.dataset.step) + n) % n]!.puzzle.id; sel = []; say(''); render(); save();
    }),
    on($('sub'), 'click', submit),
    on($('clr'), 'click', () => { sel = []; render(); }),
    on($('hint'), 'click', () => {
      const r = revealHint(cur(), prog());
      if (r.kind === 'ignored') return;
      if (r.kind === 'used') { say('힌트를 이미 썼다.'); return; }
      say('표시한 두 장은 같은 묶음이다.'); render(); save();
    }),
    on($('shuf'), 'click', () => { const s = prog(); s.order = shuffle(s.order, random); render(); save(); }),
    on($('retry'), 'click', () => { state.sets[state.cur] = freshProgress(cur(), random); sel = []; say(''); render(); save(); }),
    on($('next'), 'click', () => {
      const i = puzzles.findIndex((rp) => rp.puzzle.id === state.cur);
      let nxt: ResolvedPuzzle | undefined;
      for (let k = 1; k < puzzles.length && !nxt; k++) {
        const c = puzzles[(i + k) % puzzles.length]!;
        if (!state.sets[c.puzzle.id]!.done) nxt = c;
      }
      state.cur = (nxt ?? puzzles[0]!).puzzle.id; sel = []; say(''); render(); save();
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* 스크롤 불가 환경 */ }
    }),
    on($('copy'), 'click', async () => {
      try { await navigator.clipboard.writeText(shareText(cur(), prog())); say('복사했다.'); }
      catch { say('복사가 막혀 있다. 위 결과를 직접 선택해 복사해 줘.'); }
    }),
    on<KeyboardEvent>(document, 'keydown', (e) => {
      if (e.key === 'Enter' && sel.length === 4 && !(e.target as Element).closest?.('.nav,.btn')) submit();
    }),
    // 불러오지 못한 아이콘은 숨긴다 (error는 버블링하지 않아 캡처로 받는다)
    on<Event>(root, 'error', (e) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'IMG') t.style.visibility = 'hidden';
    }, true),
  ];

  render();
  return { destroy: () => cleanups.forEach((f) => f()) };
}
