import { KEYWORD_KO } from '../game/labels.ts';
import type { ResolvedPuzzle } from '../game/resolve.ts';
import type { Gift, SavedState, SetProgress } from '../types.ts';

export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 아이콘은 위키 이미지 URL로만 참조한다 (D-003). 없으면 그리지 않는다. */
const icon = (gift: Gift, cls?: string) =>
  gift.icon ? `<img${cls ? ` class="${cls}"` : ''} src="${esc(gift.icon)}" alt="" referrerpolicy="no-referrer"${cls ? ' draggable="false"' : ''}>` : '';

export function shellHTML(): string {
  return `<div class="wrap">
<div class="top">
  <h1 id="ptitle">림버스 기프트 커넥션<small>공통점 있는 기프트 4개씩, 네 묶음을 찾아라</small></h1>
  <div class="tabs" id="tabs" role="group" aria-label="세트 선택"></div>
</div>
<div class="board" id="board" aria-live="polite"></div>
<div class="bar">
  <div class="pips" id="pips" aria-label="남은 실수"></div>
  <div class="btns">
    <button class="btn" id="hint" type="button">힌트</button>
    <button class="btn" id="shuf" type="button">섞기</button>
    <button class="btn" id="clr" type="button">선택 해제</button>
    <button class="btn go" id="sub" type="button">제출</button>
  </div>
</div>
<div class="msg" id="msg" role="status"></div>
<div class="end" id="end">
  <h2 id="endH"></h2>
  <p id="endP"></p>
  <pre id="share"></pre>
  <div class="btns" style="justify-content:center">
    <button class="btn" id="copy" type="button">결과 복사</button>
    <button class="btn" id="retry" type="button">이 세트 다시</button>
    <button class="btn go" id="next" type="button">다음 세트</button>
  </div>
</div>
<p class="foot">기프트 이름은 한국어 클라이언트 텍스트, 티어·키워드는 <a href="https://limbuscompany.wiki.gg/wiki/List_of_E.G.O_Gifts">Limbus Company Wiki</a> 데이터(2026년 12월 기준)를 썼다. 시즌 개편으로 바뀐 기프트는 위키 기준. 아이콘은 파일에 담지 않고 위키에서 바로 불러오니 인터넷 연결이 필요하다.</p>
<p class="foot" id="rights">비공식 팬 프로젝트다. 림버스 컴퍼니와 모든 게임 자산의 권리는 Project Moon에 있다.</p>
</div>`;
}

/** 지금 세트 제목 하나와 양옆 화살표. 세트가 늘어도 한 줄에 들어간다 (D-029). */
export function tabsHTML(puzzles: ResolvedPuzzle[], state: SavedState): string {
  const i = puzzles.findIndex((rp) => rp.puzzle.id === state.cur);
  const rp = puzzles[i]!;
  const s = state.sets[rp.puzzle.id]!;
  const st = s.done ? (s.solved.length === 4 ? '✓' : '✕') : (s.solved.length ? `${s.solved.length}/4` : '');
  const off = puzzles.length < 2 ? ' disabled' : '';
  return `<button class="nav" type="button" data-step="-1" aria-label="이전 세트"${off}>‹</button>`
    + `<span class="tab" aria-live="polite">${i + 1} ${esc(rp.puzzle.title)}<span class="st">${st}</span></span>`
    + `<button class="nav" type="button" data-step="1" aria-label="다음 세트"${off}>›</button>`;
}

export function rowHTML(rp: ResolvedPuzzle, s: SetProgress, gi: number, missed: boolean): string {
  const g = rp.puzzle.groups[gi]!;
  const its = rp.groups[gi]!.map((gift) =>
    `<span>${icon(gift)}${esc(gift.nameKo)}<i>${esc(gift.tier)} · ${esc(KEYWORD_KO[gift.keyword])}</i></span>`).join('');
  return `<div class="row l${g.level}${missed ? ' missed' : ''}"><h3>${esc(g.label)}</h3><div class="its">${its}</div>${s.done ? `<p class="note">${esc(g.note)}</p>` : ''}</div>`;
}

/** hinted: 힌트로 공개한 카드 (D-014). 선택 강조와 따로 보인다. */
export function tileHTML(gift: Gift, selected: boolean, hinted = false): string {
  return `<button class="tile${hinted ? ' hint' : ''}" type="button" data-id="${gift.id}" aria-pressed="${selected}">${icon(gift, 'ic')}<span>${esc(gift.nameKo)}</span></button>`;
}

export function pipsHTML(mistakes: number): string {
  return '남은 실수 ' + [0, 1, 2, 3].map((i) => `<span class="pip${i < mistakes ? ' used' : ''}"></span>`).join('');
}
