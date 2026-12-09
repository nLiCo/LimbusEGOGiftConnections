// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../game/storage.ts';
import { fakeSet } from '../testing/fakes.ts';
import type { Gift, Puzzle, SavedState } from '../types.ts';
import { mount, type AppHandle } from './app.ts';

// 가짜 세트 a·b·c: 세트 a의 묶음 g는 '가짜{4g+1}' .. '가짜{4g+4}'
const A = fakeSet('a', 11, 1, '첫째');
const B = fakeSet('b', 12, 101, '둘째');
const C = fakeSet('c', 13, 201, '셋째');
const rnd = () => 0.3;

let handles: AppHandle[] = [];
let root: HTMLElement;
function start(puzzles: Puzzle[], gifts: Gift[], target?: HTMLElement): HTMLElement {
  const el = target ?? document.body.appendChild(document.createElement('div'));
  handles.push(mount(el, { puzzles, gifts, storage: localStorage, random: rnd }));
  return el;
}
const q = <T extends Element = HTMLElement>(sel: string, el: ParentNode = root) => el.querySelector<T>(sel);
const qa = (sel: string, el: ParentNode = root) => [...el.querySelectorAll<HTMLElement>(sel)];
const tile = (name: string) => qa('.tile').find((t) => t.textContent === name)!;
const pick = (...names: string[]) => names.forEach((n) => tile(n).click());
const names = (ids: number[]) => ids.map((n) => `가짜${n}`);
const grp = (base: number, g: number) => [1, 2, 3, 4].map((i) => `가짜${base + g * 4 + i - 1}`);
const click = (id: string) => q(`#${id}`)!.click();
// 오답 뒤에도 선택이 남으므로 먼저 해제하고 고른다
const submit = (...ns: string[]) => { click('clr'); pick(...ns); click('sub'); };
const msg = () => q('#msg')!.textContent;
// 세트 고르기는 제목 하나 + 양옆 화살표다 (D-029)
const title = () => q('.tab')!.textContent;
const step = (d: 1 | -1) => q<HTMLButtonElement>(`.nav[data-step="${d}"]`)!.click();
const goto = (n: number) => { for (let k = 0; k < 10 && !title()!.startsWith(`${n} `); k++) step(1); };
/** 다음 화살표로 한 바퀴 돌며 제목을 모은다. 끝나면 처음 세트로 돌아와 있다. */
const allTitles = () => { const out: string[] = []; const first = title(); do { out.push(title()!); step(1); } while (title() !== first && out.length < 10); return out; };
const usedPips = () => qa('.pip.used').length;
const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!) as SavedState;

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '';
  root = start([A.puzzle, B.puzzle, C.puzzle], [...A.gifts, ...B.gifts, ...C.gifts]);
});
afterEach(() => { handles.forEach((h) => h.destroy()); handles = []; });

describe('첫 화면', () => {
  it('타일 16개, 세트 제목 하나와 화살표 둘, 남은 실수 점 4개', () => {
    expect(qa('.tile')).toHaveLength(16);
    expect(qa('.tab')).toHaveLength(1);
    expect(qa('.nav').map((b) => b.getAttribute('aria-label'))).toEqual(['이전 세트', '다음 세트']);
    expect(allTitles()).toEqual(['1 첫째', '2 둘째', '3 셋째']);
    expect(qa('.pip')).toHaveLength(4);
    expect(q('h1')!.textContent).toContain('림버스 기프트 커넥션');
    expect((q('#sub') as HTMLButtonElement).disabled).toBe(true);
  });
  it('영어 이름은 화면에 없고 아이콘은 http(s) URL뿐이다', () => {
    expect(root.textContent).not.toContain('Fake');
    expect(root.innerHTML).not.toContain('data:');
    for (const img of qa('img')) expect(img.getAttribute('src')).toMatch(/^https:\/\//);
  });
  it('하단에 출처와 비공식 팬 프로젝트·권리 표기가 있다 (D-031)', () => {
    const foot = qa('.foot').map((p) => p.textContent).join(' ');
    expect(foot).toContain('Limbus Company Wiki');
    expect(foot).toContain('클라이언트 텍스트');
    expect(q('#rights')!.textContent).toBe('비공식 팬 프로젝트다. 림버스 컴퍼니와 모든 게임 자산의 권리는 Project Moon에 있다.');
  });
  it('기프트 이름은 HTML로 해석하지 않는다', () => {
    const evil = fakeSet('x', 9, 301);
    evil.gifts[0]!.nameKo = '<b id="boom">굵게</b>';
    const el = start([evil.puzzle], evil.gifts, document.body.appendChild(document.createElement('div')));
    expect(q('#boom', el)).toBeNull();
    expect(el.textContent).toContain('<b id="boom">굵게</b>');
  });
  it('아이콘이 없는 기프트는 이미지 없이 이름만 그린다', () => {
    const s = fakeSet('x', 9, 301);
    s.gifts[0]!.icon = null;
    const el = start([s.puzzle], s.gifts, document.body.appendChild(document.createElement('div')));
    const t = qa('.tile', el).find((x) => x.textContent === '가짜301')!;
    expect(t.querySelector('img')).toBeNull();
  });
});

describe('선택', () => {
  it('누르면 선택, 다시 누르면 해제, 최대 4개', () => {
    pick('가짜1', '가짜2');
    expect(qa('.tile[aria-pressed=true]')).toHaveLength(2);
    tile('가짜1').click();
    expect(qa('.tile[aria-pressed=true]')).toHaveLength(1);
    pick('가짜3', '가짜4', '가짜5', '가짜6');
    expect(qa('.tile[aria-pressed=true]')).toHaveLength(4);
    expect(tile('가짜6').getAttribute('aria-pressed')).toBe('false');
    expect((q('#sub') as HTMLButtonElement).disabled).toBe(false);
  });
  it('선택 해제 버튼', () => {
    pick('가짜1', '가짜2');
    click('clr');
    expect(qa('.tile[aria-pressed=true]')).toHaveLength(0);
  });
  it('섞기는 카드를 바꾸지 않고 순서만 바꾼다', () => {
    const before = qa('.tile').map((t) => t.textContent).sort();
    click('shuf');
    expect(qa('.tile').map((t) => t.textContent).sort()).toEqual(before);
  });
});

describe('제출', () => {
  it('정답: 묶음이 색 띠로 바뀌고 티어·키워드가 공개된다', () => {
    submit(...grp(1, 0));
    expect(qa('.tile')).toHaveLength(12);
    const row = q('.row.l0')!;
    expect(row.querySelector('h3')!.textContent).toBe('묶음 a-0');
    expect(row.textContent).toContain('II · 무키워드');
    expect(row.querySelector('.note')).toBeNull();
    expect(usedPips()).toBe(0);
    expect(msg()).toBe('');
  });
  it('오답: 실수 +1, 선택 유지, "아니다."', () => {
    submit(...names([1, 2, 5, 6]));
    expect(msg()).toBe('아니다.');
    expect(usedPips()).toBe(1);
    expect(qa('.tile[aria-pressed=true]')).toHaveLength(4);
    expect(qa('.tile')).toHaveLength(16);
  });
  it('3장이 같은 묶음이면 "하나 차이!"', () => {
    submit(...names([1, 2, 3, 5]));
    expect(msg()).toBe('하나 차이!');
    expect(usedPips()).toBe(1);
  });
  it('중복 제출: 안내만 띄우고 실수는 늘지 않는다', () => {
    submit(...names([1, 2, 5, 6]));
    click('sub');
    expect(msg()).toBe('이미 제출한 조합이다.');
    expect(usedPips()).toBe(1);
  });
  it('Enter 키로도 제출한다', () => {
    pick(...names([1, 2, 5, 6]));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(usedPips()).toBe(1);
  });
  it('승리: 퍼펙트 클리어, 해설 공개, 공유 문구에 Puzzle.no', () => {
    for (const g of [3, 2, 1, 0]) submit(...grp(1, g));
    expect(q('#endH')!.textContent).toBe('퍼펙트 클리어');
    expect(q('#end')!.classList.contains('on')).toBe(true);
    expect(qa('.row .note').map((n) => n.textContent)).toEqual(['해설 a-3', '해설 a-2', '해설 a-1', '해설 a-0']);
    expect(q('#share')!.textContent).toBe('림버스 기프트 커넥션 #11 첫째\n🟪🟪🟪🟪\n🟦🟦🟦🟦\n🟩🟩🟩🟩\n🟨🟨🟨🟨');
    expect((q('#sub') as HTMLButtonElement).disabled).toBe(true);
    expect(title()).toBe('1 첫째✓');
  });
  it('실수가 있는 승리는 "클리어"', () => {
    submit(...names([1, 2, 5, 6]));
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    expect(q('#endH')!.textContent).toBe('클리어');
    expect(q('#endP')!.textContent).toBe('실수 1번으로 네 묶음을 모두 찾았다.');
  });
  it('패배: 실수 4번이면 남은 묶음을 점선 띠로 공개한다', () => {
    submit(...grp(1, 1));
    for (const w of [[1, 2, 9, 10], [1, 2, 13, 14], [3, 4, 9, 10], [3, 4, 13, 14]]) submit(...names(w));
    expect(q('#endH')!.textContent).toBe('파멸');
    expect(q('#endP')!.textContent).toBe('실수 4번. 남은 묶음은 점선 띠로 공개했다.');
    expect(qa('.row.missed')).toHaveLength(3);
    expect(qa('.row')).toHaveLength(4);
    expect(qa('.tile')).toHaveLength(0);
    expect(usedPips()).toBe(4);
    expect(title()).toBe('1 첫째✕');
    expect(q('#share')!.textContent).toBe('림버스 기프트 커넥션 #11 첫째\n🟩🟩🟩🟩\n🟨🟨🟦🟦\n🟨🟨🟪🟪\n🟨🟨🟦🟦\n🟨🟨🟪🟪');
  });
});

describe('세트 이동', () => {
  it('다음 화살표를 누르면 다음 세트로, 선택은 비워진다', () => {
    pick('가짜1');
    step(1);
    expect(title()).toBe('2 둘째');
    expect(qa('.tile').map((t) => t.textContent).sort()).toEqual(names(Array.from({ length: 16 }, (_, i) => 101 + i)).sort());
    expect(qa('.tile[aria-pressed=true]')).toHaveLength(0);
  });
  it('화살표는 끝에서 반대쪽 끝으로 돈다', () => {
    step(-1);
    expect(title()).toBe('3 셋째');
    step(1);
    expect(title()).toBe('1 첫째');
    expect(saved().cur).toBe('a');
  });
  it('세트가 하나면 화살표를 끈다', () => {
    const el = start([A.puzzle], A.gifts, document.body.appendChild(document.createElement('div')));
    expect(qa('.nav', el).every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  });
  it('제목에 진행 상태: n/4', () => {
    submit(...grp(1, 0));
    expect(title()).toBe('1 첫째1/4');
  });
  it('다음 세트: 아직 안 끝난 다음 세트로 간다', () => {
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    click('next');
    expect(title()).toBe('2 둘째');
  });
  it('모든 세트를 끝냈으면 버튼이 "처음 세트로"', () => {
    for (const [i, base] of [[0, 1], [1, 101], [2, 201]] as const) {
      goto(i + 1);
      for (const g of [0, 1, 2, 3]) submit(...grp(base, g));
    }
    expect(q('#next')!.textContent).toBe('처음 세트로');
    click('next');
    expect(title()).toBe('1 첫째✓');
  });
  it('이 세트 다시: 이 세트만 새로 시작한다', () => {
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    click('retry');
    expect(qa('.tile')).toHaveLength(16);
    expect(q('#end')!.classList.contains('on')).toBe(false);
    expect(usedPips()).toBe(0);
    expect(saved().sets.a!.guesses).toEqual([]);
  });
});

describe('힌트 (D-014)', () => {
  const hinted = () => qa('.tile.hint').map((t) => t.textContent);
  const hintBtn = () => q<HTMLButtonElement>('#hint')!;
  const remount = () => {
    handles.forEach((h) => h.destroy()); handles = [];
    document.body.innerHTML = '';
    root = start([A.puzzle, B.puzzle, C.puzzle], [...A.gifts, ...B.gifts, ...C.gifts]);
  };

  it('가장 쉬운 묶음의 처음 두 장을 표시한다. 맞힌 것도 실수도 아니다', () => {
    expect(hinted()).toEqual([]);
    click('hint');
    expect(hinted().sort()).toEqual(['가짜1', '가짜2']);
    expect(msg()).toBe('표시한 두 장은 같은 묶음이다.');
    expect(qa('.tile')).toHaveLength(16);
    expect(q('.row')).toBeNull();
    expect(usedPips()).toBe(0);
    expect(saved().sets.a!.hint).toBe(0);
  });
  it('두 번째는 막고 안내만 한다', () => {
    click('hint');
    click('hint');
    expect(msg()).toBe('힌트를 이미 썼다.');
    expect(saved().sets.a!.hint).toBe(0);
  });
  it('섞어도, 선택해도 표시가 남는다', () => {
    click('hint');
    click('shuf');
    pick('가짜1');
    expect(hinted().sort()).toEqual(['가짜1', '가짜2']);
    expect(tile('가짜1').getAttribute('aria-pressed')).toBe('true');
  });
  it('새로고침해도 표시가 돌아온다', () => {
    click('hint');
    remount();
    expect(hinted().sort()).toEqual(['가짜1', '가짜2']);
    click('hint');
    expect(msg()).toBe('힌트를 이미 썼다.');
  });
  it('가장 쉬운 묶음을 이미 맞혔으면 다음 낮은 level을 표시한다', () => {
    submit(...grp(1, 0));
    click('hint');
    expect(hinted().sort()).toEqual(['가짜5', '가짜6']);
  });
  it('공개한 묶음을 맞히면 표시가 사라지고 힌트는 쓴 상태로 남는다', () => {
    click('hint');
    submit(...grp(1, 0));
    expect(hinted()).toEqual([]);
    click('hint');
    expect(msg()).toBe('힌트를 이미 썼다.');
  });
  it('세트마다 따로 쓴다', () => {
    click('hint');
    step(1);
    expect(hinted()).toEqual([]);
    click('hint');
    expect(hinted().sort()).toEqual(['가짜101', '가짜102']);
  });
  it('끝난 세트에서는 힌트 버튼이 꺼진다', () => {
    expect(hintBtn().disabled).toBe(false);
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    expect(hintBtn().disabled).toBe(true);
  });
  it('남은 묶음이 하나면 힌트 버튼이 꺼지고 눌러도 쓰이지 않는다', () => {
    for (const g of [0, 1]) submit(...grp(1, g));
    expect(hintBtn().disabled).toBe(false);
    submit(...grp(1, 2));
    expect(hintBtn().disabled).toBe(true);
    hintBtn().dispatchEvent(new MouseEvent('click'));
    expect('hint' in saved().sets.a!).toBe(false);
    expect(hinted()).toEqual([]);
  });
  it('힌트를 쓰면 실수 0번이어도 "클리어"이고 공유 문구 제목 줄 끝에 💡', () => {
    click('hint');
    for (const g of [3, 2, 1, 0]) submit(...grp(1, g));
    expect(q('#endH')!.textContent).toBe('클리어');
    expect(q('#endP')!.textContent).toBe('실수 0번, 힌트 1번으로 네 묶음을 모두 찾았다.');
    expect(q('#share')!.textContent).toBe('림버스 기프트 커넥션 #11 첫째 💡\n🟪🟪🟪🟪\n🟦🟦🟦🟦\n🟩🟩🟩🟩\n🟨🟨🟨🟨');
  });
  it('힌트를 안 쓰면 끝 화면 문구가 전과 같다', () => {
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    expect(q('#endP')!.textContent).toBe('실수 0번으로 네 묶음을 모두 찾았다.');
  });
  it('이 세트 다시: 힌트를 다시 쓸 수 있다', () => {
    click('hint');
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    click('retry');
    expect(hinted()).toEqual([]);
    expect('hint' in saved().sets.a!).toBe(false);
    click('hint');
    expect(hinted()).toHaveLength(2);
  });
  it('hint 필드가 없는 옛 저장본도 진행을 유지하고 힌트를 쓸 수 있다', () => {
    submit(...grp(1, 2));
    const st = saved();
    expect('hint' in st.sets.a!).toBe(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    remount();
    expect(q('.row.l2')).not.toBeNull();
    click('hint');
    expect(hinted().sort()).toEqual(['가짜1', '가짜2']);
  });
});

describe('결과 복사', () => {
  it('클립보드에 공유 문구를 쓴다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    click('copy');
    await vi.waitFor(() => expect(msg()).toBe('복사했다.'));
    expect(writeText).toHaveBeenCalledWith(q('#share')!.textContent);
  });
  it('클립보드가 막혀 있으면 안내한다', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('no')) }, configurable: true });
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    click('copy');
    await vi.waitFor(() => expect(msg()).toBe('복사가 막혀 있다. 위 결과를 직접 선택해 복사해 줘.'));
  });
});

describe('저장과 복원 (D-009)', () => {
  const play = () => {
    submit(...grp(1, 2));
    submit(...names([1, 2, 5, 6]));
    goto(2);
    submit(...names([101, 102, 105, 106]));
  };
  const remount = (puzzles: Puzzle[], gifts: Gift[]) => {
    handles.forEach((h) => h.destroy()); handles = [];
    document.body.innerHTML = '';
    root = start(puzzles, gifts);
  };
  const all = [A, B, C];
  const allGifts = all.flatMap((s) => s.gifts);

  it('v2 키로 저장하고, 카드 id는 Gift.id, 세트 키는 Puzzle.id다', () => {
    play();
    const st = saved();
    expect(st.v).toBe(2);
    expect(st.cur).toBe('b');
    expect(Object.keys(st.sets)).toEqual(['a', 'b', 'c']);
    expect(st.sets.a!.solved).toEqual([2]);
    expect(st.sets.a!.guesses[1]).toEqual({ k: '1,2,5,6', g: [0, 0, 1, 1] });
    expect(st.sets.a!.order.every((id) => id >= 1 && id <= 16)).toBe(true);
    expect(localStorage.getItem('limbus-gift-connections-v1')).toBeNull();
  });
  it('새로고침하면 세트·정답·실수·카드 순서가 그대로 돌아온다', () => {
    play();
    goto(1);
    const orderA = qa('.tile').map((t) => t.textContent);
    remount(all.map((s) => s.puzzle), allGifts);
    expect(title()).toBe('1 첫째1/4');
    expect(qa('.tile').map((t) => t.textContent)).toEqual(orderA);
    expect(q('.row.l2')).not.toBeNull();
    expect(usedPips()).toBe(1);
    goto(2);
    expect(qa('.tile')).toHaveLength(16);
    expect(usedPips()).toBe(1);
  });
  it('끝난 세트도 복원하고 공유 문구가 같다', () => {
    for (const g of [0, 1, 2, 3]) submit(...grp(1, g));
    const share = q('#share')!.textContent;
    remount(all.map((s) => s.puzzle), allGifts);
    expect(q('#end')!.classList.contains('on')).toBe(true);
    expect(q('#share')!.textContent).toBe(share);
  });
  it('세트를 추가해도 기존 진행이 유지된다', () => {
    play();
    const D = fakeSet('d', 14, 401, '넷째');
    remount([...all.map((s) => s.puzzle), D.puzzle], [...allGifts, ...D.gifts]);
    expect(title()).toBe('2 둘째');
    expect(usedPips()).toBe(1);
    expect(allTitles()).toEqual(['2 둘째', '3 셋째', '4 넷째', '1 첫째1/4']);
    goto(1);
    expect(q('.row.l2')).not.toBeNull();
  });
  it('퍼즐 members를 고친 세트만 초기화된다', () => {
    play();
    const edited = structuredClone(B.puzzle);
    [edited.groups[0], edited.groups[1]] = [edited.groups[1]!, edited.groups[0]!];
    remount([A.puzzle, edited, C.puzzle], allGifts);
    expect(usedPips()).toBe(0); // 현재 세트 b가 초기화됨
    goto(1);
    expect(q('.row.l2')).not.toBeNull();
    expect(usedPips()).toBe(1);
  });
  it('라벨만 고치면 진행이 유지되고 새 라벨이 보인다', () => {
    play();
    const edited = structuredClone(A.puzzle);
    edited.groups[2]!.label = '고친 라벨';
    remount([edited, B.puzzle, C.puzzle], allGifts);
    goto(1);
    expect(q('.row.l2 h3')!.textContent).toBe('고친 라벨');
  });
  it('데이터 문제로 세트를 못 풀어 건너뛴 동안에도 그 세트 진행을 지우지 않는다', () => {
    play();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = structuredClone(B.puzzle);
    broken.groups[0]!.members[0] = 'Missing';
    remount([A.puzzle, broken, C.puzzle], allGifts);
    expect(allTitles()).toHaveLength(2); // 화살표를 누르므로 저장이 일어난다
    err.mockRestore();
    remount(all.map((s) => s.puzzle), allGifts);
    goto(2);
    expect(usedPips()).toBe(1);
  });
  it('저장소가 깨져 있어도 처음부터 시작한다', () => {
    localStorage.setItem(STORAGE_KEY, '{oops');
    remount(all.map((s) => s.puzzle), allGifts);
    expect(qa('.tile')).toHaveLength(16);
  });
  it('저장소가 없어도 동작한다', () => {
    handles.forEach((h) => h.destroy()); handles = [];
    document.body.innerHTML = '';
    const el = document.body.appendChild(document.createElement('div'));
    handles.push(mount(el, { puzzles: [A.puzzle], gifts: A.gifts, storage: null }));
    root = el;
    submit(...grp(1, 0));
    expect(q('.row.l0')).not.toBeNull();
  });
});

describe('풀 수 없는 퍼즐', () => {
  it('기프트를 못 찾는 세트는 빼고 나머지로 시작한다', () => {
    const bad = structuredClone(B.puzzle);
    bad.groups[0]!.members[0] = 'Missing';
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.body.innerHTML = '';
    root = start([A.puzzle, bad], [...A.gifts, ...B.gifts]);
    expect(allTitles()).toEqual(['1 첫째']);
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
});
