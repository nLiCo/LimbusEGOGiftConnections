import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validatePuzzle } from '../src/puzzle/validate.ts';
import type { Gift, GiftData, Keyword, Puzzle, Sin, Tier } from '../src/types.ts';
import {
  boardFromPlan,
  boardFromPuzzle,
  boardReport,
  conditionKind,
  conditionSubject,
  draftPuzzle,
  exclusiveFusionPacks,
  findReport,
  fusionReport,
  guessCondition,
  labelNameParts,
  outPathProblem,
  packReport,
  parsePlan,
  resolveName,
  runDraft,
  setsReport,
  sameCriterionPairs,
  sharedNamePart,
  solveFlow,
  trapDirections,
  type Board,
} from './puzzles-draft.ts';

// 테스트 전용 가짜 기프트. 실제 게임 데이터가 아니다.
// 묶음 A 융합(0~3) / B '팩' 테마팩(4~7) / C 화상(8~11) / D 코스트 효과(12~15), 판 밖 재료 X·Y·Z.
// 티어·키워드·죄악은 화상 넷(=묶음 C)을 빼면 정확히 4개인 값이 없게 맞췄다.
const SINS: Sin[] = ['wrath', 'lust', 'sloth', 'gluttony', 'gloom', 'pride', 'envy'];
const ROWS: [name: string, tier: Tier, kw: Keyword][] = [
  ['가람', 'IV', 'slash'], ['나래', 'IV', 'slash'], ['다솜', 'IV', 'pierce'], ['라온', 'V', 'blunt'],
  ['마루', 'II', 'charge'], ['바다', 'II', 'charge'], ['사랑', 'I', 'none'], ['아라', 'III', 'bleed'],
  ['자두', 'I', 'burn'], ['차돌', 'II', 'burn'], ['카드', 'III', 'burn'], ['타조', 'III', 'burn'],
  ['파도', 'EX', 'none'], ['하늘', 'EX', 'none'], ['거울', 'I', 'tremor'], ['너울', 'V', 'sinking'],
];
const X = 100;
const Y = 101;
const Z = 102;

function gifts(): Gift[] {
  const on: Gift[] = ROWS.map(([nameKo, tier, keyword], i) => ({
    id: 9000 + i,
    wikiKey: `Fake ${i}`,
    nameKo,
    nameEn: `Fake En ${i}`,
    tier,
    keyword,
    sin: SINS[i % SINS.length]!,
    section: 'test',
    icon: null,
    descKo: i >= 12 ? `전투 승리 시 코스트 ${i} 획득` : `기본 효과 ${i}`,
  }));
  on[0]!.fusionOf = [9004, X]; // 묶음 B의 마루가 재료
  on[1]!.fusionOf = [Y, Z]; // '팩 BokGak' 기프트가 재료
  on[2]!.fusionOf = [X, Z];
  on[3]!.fusionOf = [X, Z];
  for (const i of [4, 5, 6, 7]) on[i]!.themePacks = ['팩', '팩 BokGak'];
  on[7]!.descKo = '상점에서 코스트 5 획득'; // 묶음 D 밖의 '코스트'
  const off = (id: number, nameKo: string, packs?: string[]): Gift => ({
    id, wikiKey: `Off ${id}`, nameKo, nameEn: `Off ${id}`, tier: 'II', keyword: 'none', sin: 'envy', section: 'test', icon: null, ...(packs ? { themePacks: packs } : {}),
  });
  return [...on, off(X, '재료엑스'), off(Y, '재료와이', ['팩 BokGak']), off(Z, '재료제트'), off(103, "Rock'n 돌")];
}

const PLAN = [
  '// 주석',
  '제목: 가짜 판',
  'id: 07-fake',
  '',
  '# 융합으로만 나옴',
  '가람', '나래', '다솜', '라온',
  '',
  '# 팩 테마팩 고유 기프트',
  '', // 라벨 뒤 빈 줄은 묶음을 닫지 않는다
  '마루', '바다', 'Fake 6', 'fake 7',
  '',
  '# 화상 기프트',
  '자두', '차돌', '카드', '타조',
  '',
  '# 코스트를 얻는 기프트',
  '파도', '하늘', '거울', '너울',
].join('\n');

const board = (text = PLAN, g = gifts()): Board => {
  const r = boardFromPlan(parsePlan(text), g);
  if (!r.board) throw new Error(r.errors.join('\n'));
  return r.board;
};
const report = (b: Board, puzzles: Puzzle[] = [], grep: string[] = [], g = gifts()): string => boardReport(b, g, puzzles, { grep }).join('\n');
const swap = (text: string, from: string, to: string): string => text.replace(new RegExp(`^${from}$`, 'm'), to);

describe('parsePlan', () => {
  it('제목·id·no, 라벨, 빈 줄, 주석, BOM을 읽는다', () => {
    const p = parsePlan('﻿' + PLAN.replace('id: 07-fake', 'id: 07-fake\nno: 7'));
    expect([p.title, p.id, p.no]).toEqual(['가짜 판', '07-fake', 7]);
    expect(p.blocks.map((b) => b.label)).toEqual(['융합으로만 나옴', '팩 테마팩 고유 기프트', '화상 기프트', '코스트를 얻는 기프트']);
    expect(p.blocks[1]!.names).toEqual(['마루', '바다', 'Fake 6', 'fake 7']);
  });

  it('라벨 없이 빈 줄로만 나눈 목록도 읽는다', () => {
    const p = parsePlan('가람\n나래\n\n다솜\r\n');
    expect(p.blocks.map((b) => [b.label, b.names])).toEqual([['', ['가람', '나래']], ['', ['다솜']]]);
  });
});

describe('resolveName', () => {
  it('wikiKey(대소문자·둥근 따옴표 무시), 한국어 이름, 영어 이름으로 찾는다', () => {
    const g = gifts();
    expect(resolveName('fake 3', g).gift?.nameKo).toBe('라온');
    expect(resolveName('  가람 ', g).gift?.wikiKey).toBe('Fake 0');
    expect(resolveName('Fake En 5', g).gift?.nameKo).toBe('바다');
    expect(resolveName('Off 103', g).gift?.wikiKey).toBe('Off 103');
    const curly = [...g, { ...g[0]!, id: 1, wikiKey: 'Hellterfly’s Dream', nameKo: '지옥나비', nameEn: 'x' }];
    expect(resolveName("hellterfly's dream", curly).gift?.nameKo).toBe('지옥나비');
  });

  it('못 찾으면 비슷한 후보를, 둘 이상이면 고르지 않고 알린다', () => {
    const g = gifts();
    const miss = resolveName('재료', g);
    expect(miss.gift).toBeUndefined();
    expect(miss.problem).toBe('찾지 못했다');
    expect(miss.candidates.map((c) => c.nameKo)).toEqual(['재료엑스', '재료와이', '재료제트']);
    const dup = resolveName('가람', [...g, { ...g[0]!, id: 1, wikiKey: 'Other' }]);
    expect(dup.gift).toBeUndefined();
    expect(dup.problem).toBe('둘 이상 걸린다');
  });
});

describe('boardFromPlan', () => {
  it('4묶음 × 4장이면 순서대로 level 0~3과 짐작한 조건을 붙인다', () => {
    const b = board();
    expect(b.groups!.map((g) => g.level)).toEqual([0, 1, 2, 3]);
    expect(b.groups!.map((g) => g.strict)).toEqual([
      { fusionOnly: true },
      { themePack: '팩' },
      { keyword: 'burn' },
      { members: ['Fake 12', 'Fake 13', 'Fake 14', 'Fake 15'] },
    ]);
    expect(b.cards).toHaveLength(16);
    expect([b.title, b.id]).toEqual(['가짜 판', '07-fake']);
  });

  it('못 찾은 이름과 겹친 카드는 오류', () => {
    const r1 = boardFromPlan(parsePlan(swap(PLAN, '라온', '재료')), gifts());
    expect(r1.board).toBeUndefined();
    expect(r1.errors[0]).toContain("'재료': 찾지 못했다. 후보: 재료엑스 = Off 100");
    const r2 = boardFromPlan(parsePlan(swap(PLAN, '라온', 'Fake 0')), gifts());
    expect(r2.errors).toEqual(['두 번 나온다: 가람(Fake 0)']);
  });

  it('4×4가 아니면 묶음 없는 후보 목록으로 본다', () => {
    const b = board('가람\n나래\n마루');
    expect(b.groups).toBeNull();
    expect(b.cards).toHaveLength(3);
  });
});

describe('guessCondition', () => {
  const g = gifts();
  const pick = (...i: number[]): Gift[] => i.map((n) => g[n]!);
  it('라벨과 네 장의 공통 속성으로 짐작한다', () => {
    expect(guessCondition('팩 테마팩 고유 기프트', pick(4, 5, 6, 7))).toEqual({ themePack: '팩' });
    expect(guessCondition('융합으로만 나옴', pick(0, 1, 2, 3))).toEqual({ fusionOnly: true });
    expect(guessCondition('화상 기프트', pick(8, 9, 10, 11))).toEqual({ keyword: 'burn' });
    // 라벨에 '테마팩'이 있어도 공통 원판이 없으면 members
    expect(guessCondition('팩 테마팩 고유 기프트', pick(4, 5, 6, 8))).toEqual({ members: ['Fake 4', 'Fake 5', 'Fake 6', 'Fake 8'] });
  });

  it("따옴표 안 글자는 nameHas, '○○은 아님'은 notKeyword", () => {
    const named = ['불 하나', '불 둘', '불 셋', '불 넷'].map((n, i) => ({ ...g[4 + i]!, nameKo: n }));
    expect(guessCondition("이름엔 '불', 화상은 아님", named)).toEqual({ nameHas: '불', notKeyword: 'burn' });
    expect(guessCondition('이름엔 피, 화상은 아님', pick(4, 5, 6, 7))).toEqual({ notKeyword: 'burn', members: ['Fake 4', 'Fake 5', 'Fake 6', 'Fake 7'] });
  });
});

describe('묶음 종류', () => {
  it('엄격 조건으로 종류와 대상을 정한다', () => {
    expect(conditionKind({ themePack: '팩' })).toBe('출처·테마팩');
    expect(conditionKind({ fusionOnly: true })).toBe('출처·융합');
    expect(conditionKind({ nameHas: '불', notKeyword: 'burn' })).toBe('키워드+이름 함정');
    expect(conditionKind({ notKeyword: 'bleed', members: ['a'] })).toBe('키워드+이름 함정');
    expect(conditionKind({ keyword: 'charge' })).toBe('키워드');
    expect(conditionKind({ nameHas: '조각', tier: 'IV' })).toBe('이름 패턴');
    expect(conditionKind({ tierMin: 'IV' })).toBe('티어');
    expect(conditionKind({ members: ['a'] })).toBe('사람 판단(효과·뜻)');
    expect(conditionSubject({ themePack: '팩 BokGak' })).toBe('팩');
    expect(conditionSubject({ nameHas: '불', notKeyword: 'burn' })).toBe("이름 '불'");
    expect(conditionSubject({ members: ['a'] })).toBeUndefined();
  });
});

describe('이름 비교', () => {
  it('공유하는 가장 긴 부분 (2자 이상, 공백 무시)', () => {
    expect(sharedNamePart('의체관절 서보모터', '영구동력 서보모터')).toBe('서보모터');
    expect(sharedNamePart('통상 작전용 장비', '고위험 작전용 장비')).toBe('작전용장비');
    expect(sharedNamePart('거울', '너울')).toBe('');
  });

  it('라벨에 쓴 공통 글자 중 가장 긴 것', () => {
    expect(labelNameParts(['구멍난 기억', '잘려나간 기억', '달의 기억'], "4등급 이상의 '○○ 기억'")).toEqual(['기억']);
    expect(labelNameParts(['불결함', '선불 시간 영수증'], "이름엔 '불'")).toEqual(['불']);
    expect(labelNameParts(['가람', '나래'], '아무 라벨')).toEqual([]);
  });
});

describe('boardReport', () => {
  it('표에 테마팩·융합 재료(판 위면 묶음 표시)를 낸다', () => {
    const out = report(board());
    expect(out).toContain('0 | 가람 | Fake 0 | IV | 참격 | wrath | - | 융합 결과 = 마루[묶음 1] + 재료엑스');
    expect(out).toContain('1 | 마루 | Fake 4 | II | 충전 | gloom | 팩, 팩 BokGak | 재료로 → 가람[묶음 0]');
  });

  it('정확히 4장인 값: 라벨 기준과 같으면 괜찮음', () => {
    const out = report(board());
    expect(out).toContain('키워드: 화상 4★');
    expect(out).toContain('괜찮음: 키워드 화상 4장 = 묶음 2(화상 기프트), 라벨 기준과 같다');
    expect(out).not.toContain('실패(규칙 4)');
  });

  it('정확히 4장인 값이 한 묶음 전체면 그 값만으로 갈린다고 알린다 (세트 5 III티어)', () => {
    const g = gifts();
    g[14]!.tier = 'EX';
    g[15]!.tier = 'EX';
    expect(report(board(PLAN, g), [], [], g)).toContain('주의: 티어 EX 4장 = 묶음 3(코스트를 얻는 기프트). 검증기는 통과하지만 티어만으로 이 묶음이 갈린다');
  });

  it('정확히 4장인 값이 묶음과 다르면 규칙 4 실패', () => {
    const g = gifts();
    g[12]!.tier = 'IV'; // IV: 가람·나래·다솜 + 파도
    const out = report(board(PLAN, g), [], [], g);
    expect(out).toContain('실패(규칙 4): 티어 IV 4장이 다른 정답이 된다 — 가람, 나래, 다솜, 파도');
    expect(out).toContain('실패 [규칙 4]');
  });

  it('묶음 공통 속성을 가진 판 위 다른 카드를 함정 후보로 낸다', () => {
    const g = gifts();
    g[8]!.fusionOf = [X, Z]; // 화상 묶음의 자두도 융합
    const out = report(board(PLAN, g), [], [], g);
    expect(out).toContain('융합으로만 나옴: 다른 카드 자두[묶음 2]');
    expect(out).toContain('테마팩 팩(원판·BokGak 포함): 판 위 다른 카드 없음');
    expect(out).toContain('묶음이 다른 카드끼리 이름 겹침 (2자 이상): 없음');
  });

  it('함정 방향: 집 묶음이 미끼 묶음보다 나중에 풀리면 주의, 먼저면 괜찮음 (D-037)', () => {
    const g = gifts();
    g[8]!.fusionOf = [X, Z]; // 화상 묶음(level 2)의 자두가 융합 묶음(level 0) 조건에도 맞는다
    const b = board(PLAN, g);
    expect(trapDirections(b.groups!).map((t) => [t.card.nameKo, t.home, t.bait, t.ok])).toEqual([['자두', 2, 0, false]]);
    expect(report(b, [], [], g)).toContain('주의: 자두 집 묶음 2(level 2) → 미끼 묶음 0(level 0 융합으로만 나옴)');
    // 융합 묶음을 화상 묶음 뒤로 보내면 집이 먼저 풀린다
    const fusion = '# 융합으로만 나옴\n가람\n나래\n다솜\n라온';
    const burn = '# 화상 기프트\n자두\n차돌\n카드\n타조';
    const swapped = PLAN.replace(fusion, '@@').replace(burn, fusion).replace('@@', burn);
    expect(trapDirections(board(swapped, g).groups!).every((t) => t.ok)).toBe(true);
    // 티어·무키워드 공통점은 함정 근거로 보지 않는다
    expect(trapDirections(board().groups!)).toEqual([]);
    // 데이터 전체(byId)를 주면 테마팩 재료로 만든 융합도 그 테마팩 묶음의 함정으로 본다 (세트 9 첫 판 이전칠자)
    const base = report(board());
    expect(base).toContain('함정 방향 (D-037, 집이 미끼 묶음보다 먼저 풀려야 한다. 마지막 8장의 두 묶음 사이는 무관): 2개');
    expect(base).toContain('괜찮음: 가람 집 묶음 0(level 0) → 미끼 묶음 1(level 1 팩 테마팩 고유 기프트)');
    expect(base).toContain('괜찮음: 나래 집 묶음 0(level 0) → 미끼 묶음 1(level 1 팩 테마팩 고유 기프트)');
    expect(base).toContain('팩 재료로 만든 융합: 다른 카드 가람[묶음 0], 나래[묶음 0]');
    // 마지막 8장의 두 묶음(level 2·3) 사이는 집이 더 어려워도 괜찮음
    const g2 = gifts();
    g2[12]!.keyword = 'burn'; // 코스트 묶음(level 3)의 파도가 화상 묶음(level 2) 조건에도 맞는다
    expect(trapDirections(board(PLAN, g2).groups!).map((t) => [t.card.nameKo, t.home, t.bait, t.ok])).toEqual([['파도', 3, 2, true]]);
  });

  it('같은 기준 묶음 (D-038): 같은 조건 축, 둘 다 편성 전용, 라벨 같은 낱말', () => {
    const b = board();
    expect(sameCriterionPairs(b.groups!)).toEqual([]);
    expect(report(b)).toContain('같은 기준 묶음 (D-038, 한 세트에 하나만): 없음');
    // 키워드 조건 둘 (A: 충전·파열, B: 화상·화상 아님)
    const kw = draftPuzzle(board(), []);
    kw.groups[3]!.predicate = { strict: { notKeyword: 'burn', members: kw.groups[3]!.members } };
    const pk = boardFromPuzzle(kw, gifts()).board!;
    expect(sameCriterionPairs(pk.groups!)).toEqual([{ a: 2, b: 3, why: ['둘 다 키워드 조건'] }]);
    // 라벨 같은 낱말 ('기프트'·'있는'·'효과가'·'고유'는 빼고 본다)
    const lab = board(PLAN.replace('# 화상 기프트', '# 체력을 회복하는 기프트').replace('# 코스트를 얻는 기프트', '# 정신력을 회복하는 기프트'));
    expect(sameCriterionPairs(lab.groups!)).toEqual([{ a: 2, b: 3, why: ["라벨에 같은 낱말 '회복하는'"] }]);
    // 넷 다 편성 전용인 묶음 둘
    const g = gifts();
    for (const i of [8, 9, 10, 11]) g[i]!.descKo = '[편성 4번 인격 전용 효과] x';
    for (const i of [12, 13, 14, 15]) g[i]!.descKo = '[편성 6번 인격 전용 효과] x';
    const out = report(board(PLAN, g), [], [], g);
    expect(out).toContain('확인: 묶음 2(화상 기프트) · 묶음 3(코스트를 얻는 기프트) — 둘 다 편성 전용 효과');
  });

  it('풀이 흐름 (D-037): 단계별 후보 수, 마지막 8장 교차 함정, 첫 줄 뒤 남는 함정', () => {
    const plain = solveFlow(board().groups!);
    expect(plain.order).toEqual([0, 1, 2, 3]);
    expect(plain.stages.map((m) => [...m.values()])).toEqual([[4, 4, 4, 4], [4, 4, 4], [4, 4]]);
    expect(plain.cross).toEqual([]);
    expect(plain.liveTraps).toEqual([]);
    const out = report(board());
    expect(out).toContain('괜찮음: 첫 줄 묶음 0(융합으로만 나옴) 후보가 딱 4장');
    expect(out).toContain('참고: 12장 단계에 함정이 없다');
    expect(out).toContain('주의: 마지막 8장에 두 묶음 조건에 다 맞는 카드가 없다');
    expect(out).toContain('주의: 첫 줄 뒤에 남는 함정이 없다');
    // 화상 묶음의 자두가 융합이면 첫 줄 후보가 5장, 코스트 묶음 loose에 화상 카드를 적으면 마지막 8장 교차 함정
    const g = gifts();
    g[8]!.fusionOf = [X, Z];
    const p = draftPuzzle(board(PLAN, g), []);
    p.groups[3]!.predicate = { strict: { members: p.groups[3]!.members }, loose: { members: [...p.groups[3]!.members, 'Fake 11'] } };
    const f = solveFlow(boardFromPuzzle(p, g).board!.groups!);
    expect(f.stages[0]!.get(0)).toBe(5);
    expect(f.cross.map((c) => c.nameKo)).toEqual(['타조']);
    expect(f.liveTraps.map((c) => c.nameKo)).toEqual(['자두', '타조']);
    const out2 = report(boardFromPuzzle(p, g).board!, [], [], g);
    expect(out2).toContain('주의: 첫 줄 묶음 0(융합으로만 나옴) 후보가 5장');
    expect(out2).toContain('괜찮음: 마지막 두 묶음 사이 교차 함정 타조');
    expect(out2).toContain('첫 줄 뒤에도 남는 함정 2장 (1~3장 권장');
  });

  it('묶음이 다른 카드끼리 이름이 겹치면 loose 후보로 낸다', () => {
    const g = gifts();
    g[3]!.nameKo = '큰 바다';
    const out = report(board(swap(PLAN, '라온', '큰 바다'), g), [], [], g);
    expect(out).toContain("묶음이 다른 카드끼리 이름 겹침 (2자 이상): 1쌍");
    expect(out).toContain("'바다': 큰 바다[묶음 0] · 바다[묶음 1]");
  });

  it('--grep은 판 위 설명문만 훑고 묶음을 표시한다 (D-027)', () => {
    const out = report(board(), [], ['코스트']);
    expect(out).toContain("'코스트': 5장");
    expect(out).toContain('아라[묶음 1]: 상점에서 코스트 5 획득');
    expect(out).toContain('파도[묶음 3]: 전투 승리 시 코스트 12 획득');
  });

  it('테마팩 묶음이 있는 판에 BokGak판에만 있는 기프트가 있으면 걸린다 (D-028)', () => {
    expect(report(board())).toContain('없음 (본 테마팩: 팩)');
    const out = report(board(swap(PLAN, '너울', '재료와이')));
    expect(out).toContain("걸림: 재료와이[묶음 3] — '팩 BokGak'에만 있다");
  });

  it('재료가 모두 그 테마팩인 전용 융합은 그 테마팩 묶음이 있는 판에서 걸린다 (D-039)', () => {
    const g = gifts();
    const byId = new Map(g.map((x) => [x.id, x]));
    expect(exclusiveFusionPacks(g[0]!, byId)).toEqual([]); // 가람 = 마루(팩) + 재료엑스(테마팩 없음)
    g[1]!.fusionOf = [9004, Y]; // 나래 = 마루(팩) + 재료와이(팩 BokGak)
    expect(exclusiveFusionPacks(g[1]!, byId)).toEqual(['팩']);
    const out = report(board(PLAN, g), [], [], g);
    expect(out).toContain("걸림: 나래[묶음 0] — 재료가 모두 '팩' 기프트인 전용 융합이다");
    expect(out).not.toContain('걸림: 가람');
  });

  it('힌트 카드가 더 높은 level 묶음의 카드로 만든 융합이면 주의, 낮으면 괜찮음 (세트 5 리뷰)', () => {
    const out = report(board());
    expect(out).toContain('주의: 가람[묶음 0] = 융합(재료에 마루[묶음 1]) → 묶음 1(level 1 팩 테마팩 고유 기프트)를 가리킬 수 있다 — 그 묶음이 힌트 때 아직 안 풀려 있을 수 있다 (puzzles:check 경고)');
    expect(out).toContain("주의: 나래[묶음 0] = '팩' 계열(재료와이)로 만든 융합");
    expect(out).toContain('참고: 마루[묶음 1] → 가람[묶음 0]의 융합 재료');
    // 융합 묶음과 팩 묶음의 순서를 바꾸면 팩 묶음이 먼저 풀린다
    const fusion = '# 융합으로만 나옴\n가람\n나래\n다솜\n라온';
    const pack = '# 팩 테마팩 고유 기프트\n\n마루\n바다\nFake 6\nfake 7';
    expect(PLAN).toContain(fusion);
    expect(PLAN).toContain(pack);
    const swapped = PLAN.replace(fusion, '@@').replace(pack, fusion).replace('@@', pack);
    const out2 = report(board(swapped));
    expect(out2).toContain('괜찮음: 가람[묶음 1] = 융합(재료에 마루[묶음 0])');
    expect(out2).not.toContain('주의: 가람[묶음 1] = 융합');
    expect(out2).not.toContain('(puzzles:check 경고)');
    // 대신 가람(융합, level 1)이 팩 묶음(level 0)의 함정이라 함정 방향이 주의다
    expect(out2).toContain('주의: 가람 집 묶음 1(level 1) → 미끼 묶음 0(level 0 팩 테마팩 고유 기프트)');
  });

  it('판정 조건에 맞는 힌트 카드는 D-022 실패, 이름이 겹치면 확인', () => {
    // 화상 묶음의 loose에 코스트 묶음 첫 장(파도)을 함정으로 적으면 그 카드는 힌트 자리에 둘 수 없다
    const p = draftPuzzle(board(), []);
    p.groups[2]!.predicate = { strict: { keyword: 'burn' }, loose: { members: ['Fake 8', 'Fake 9', 'Fake 10', 'Fake 11', 'Fake 12'] } };
    const out = report(boardFromPuzzle(p, gifts()).board!);
    expect(out).toContain('실패(D-022): 파도[묶음 3]가 묶음 2(level 2 화상 기프트)의 판정 조건에도 맞는다');
    const g2 = gifts();
    g2[0]!.nameKo = '바다거북';
    expect(report(board(swap(PLAN, '가람', '바다거북'), g2), [], [], g2)).toContain("확인: 바다거북[묶음 0]와 바다[묶음 1]의 이름에 '바다'");
  });

  it('기존 세트와 묶음 종류·라벨·대상·카드가 겹치는지 낸다', () => {
    const old1 = { ...draftPuzzle(board(), []), id: '01-old', no: 1 };
    old1.groups = old1.groups.map((g) => ({ ...g, members: g.members.map((m) => (m === 'Fake 0' ? 'Fake 0' : `Old ${m}`)) }));
    const old2: Puzzle = { ...old1, id: '02-old', no: 2, groups: old1.groups.map((g, i) => (i === 0 ? { ...g, label: '다른 라벨' } : g)) };
    const out = report(board(), [old1, old2]);
    expect(out).toContain('묶음 0 [출처·융합] 융합으로만 나옴');
    expect(out).toContain('같은 종류: 세트 1·2 (2/2) — 직전 2세트 연속(1·2)');
    expect(out).toContain('참고 같은 라벨: 세트 1');
    expect(out).toContain("참고 같은 대상: 세트 1 '팩 테마팩 고유 기프트', 세트 2 '팩 테마팩 고유 기프트'");
    expect(out).toContain('참고 같은 구성: 세트 1·2');
    const old3: Puzzle = { ...old2, id: '03-old', no: 3 };
    const out3 = report(board(), [old1, old2, old3]);
    // 세트끼리 겹침은 참고만 낸다 (D-036, 2026-12-11). 연속이어도 주의가 없다
    expect(out3).toContain('직전 3세트 연속(1·2·3)');
    expect(out3).not.toContain('주의(D-036)');
    expect(out3).toContain("참고 같은 대상: 세트 1 '팩 테마팩 고유 기프트'");
    expect(out).toContain("세트 1 '융합으로만 나옴'의 카드 1장: 가람");
    // no를 주면 그보다 앞 번호 세트만 본다
    const b = board(PLAN.replace('id: 07-fake', 'id: 07-fake\nno: 2'));
    const out2 = report(b, [old1, old2]);
    expect(out2).toContain('세트 2보다 앞 번호만');
    expect(out2).not.toContain('세트 1·2');
  });

  it('묶음 없는 후보 목록은 표·개수·찾기·BokGak·겹침만 낸다', () => {
    const out = report(board('마루\n바다\n재료와이\n가람'), [], ['효과']);
    expect(out).toContain('묶음 없음(후보 목록)');
    expect(out).toContain('주의: 판은 16장이어야 한다 (지금 4장)');
    expect(out).toContain("걸림: 재료와이[판] — '팩 BokGak'에만 있다");
    expect(out).not.toContain('== 6.');
  });
});

describe('draftPuzzle', () => {
  it('스냅샷 없는 Puzzle 뼈대이고, 검증기에서 규칙 7(스냅샷)만 걸린다', () => {
    const p = draftPuzzle(board(), [{ ...draftPuzzle(board(), []), no: 6 }]);
    expect(p.no).toBe(7);
    expect(p.id).toBe('07-fake');
    expect(p).not.toHaveProperty('snapshot');
    expect(p).not.toHaveProperty('verifiedAt');
    const r = validatePuzzle(p, gifts());
    expect(r.rules1to6Ok).toBe(true);
    expect(new Set(r.errors.map((e) => e.rule))).toEqual(new Set([7]));
    expect(report(board())).toContain('== 8. 검증기 규칙 1~6 (스냅샷 규칙 7은 빼고 본다) ==\n  통과');
  });

  it('id가 없으면 번호로 자리표시 id를 만든다', () => {
    expect(draftPuzzle(board(PLAN.replace('id: 07-fake\n', '')), []).id).toBe('01-draft');
  });
});

describe('데이터 훑기', () => {
  it('find: 이름과 설명문', () => {
    const out = findReport('코스트', gifts()).join('\n');
    expect(out).toContain("설명문에 '코스트': 5개");
    expect(findReport('재료', gifts()).join('\n')).toContain("이름·wikiKey에 '재료': 3개");
  });

  it('pack: 목록, 원판·BokGak 구분, 재료로 쓰는 융합', () => {
    expect(packReport(gifts()).join('\n')).toContain('팩: 4 / BokGak 5');
    const out = packReport(gifts(), '팩 BokGak').join('\n');
    expect(out).toContain('[원판·BokGak] 마루(II·충전) = Fake 4');
    expect(out).toContain('[BokGak만] 재료와이(II·무키워드) = Off 101');
    expect(out).toContain('가람(IV·참격) = 마루 + 재료엑스');
    expect(packReport(gifts(), '없는팩')[0]).toContain('없다');
  });

  it('fusion: 재료와 재료의 테마팩', () => {
    expect(fusionReport(gifts()).join('\n')).toContain('나래(IV·참격) = 재료와이(팩) + 재료제트');
  });

  it('sets: 기존 세트의 묶음 종류', () => {
    const out = setsReport([{ ...draftPuzzle(board(), []), no: 3, title: '옛 판' }]).join('\n');
    expect(out).toContain('세트 3 옛 판');
    expect(out).toContain('1 [출처·테마팩: 팩] 팩 테마팩 고유 기프트');
    expect(out).toContain('출처·융합: 세트 3');
  });
});

describe('outPathProblem', () => {
  it('puzzles/와 src/data/ 안, 이미 있는 파일은 거절한다', () => {
    const root = mkdtempSync(join(tmpdir(), 'draft-root-'));
    try {
      writeFileSync(join(root, 'have.json'), '{}');
      expect(outPathProblem('puzzles/07-x.json', root, root)).toContain('puzzles/ 안에는 쓰지 않는다');
      expect(outPathProblem(join(root, 'src', 'data', 'x.json'), root, root)).toContain('src/data/ 안에는');
      expect(outPathProblem('have.json', root, root)).toContain('이미 있는 파일');
      expect(outPathProblem('draft/07-x.json', root, root)).toBeNull();
      expect(outPathProblem('puzzles-drafts/07-x.json', root, root)).toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('runDraft (CLI)', () => {
  let root: string;
  let puzzlesDir: string;
  let giftsPath: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'draft-cli-'));
    puzzlesDir = join(root, 'puzzles');
    giftsPath = join(root, 'gifts.json');
    mkdirSync(puzzlesDir);
    writeFileSync(join(puzzlesDir, '.gitkeep'), '');
    const data: GiftData = { generatedAt: '2026-12-10', sources: [], gifts: gifts() };
    writeFileSync(giftsPath, JSON.stringify(data));
    writeFileSync(join(root, 'plan.txt'), PLAN);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const run = (...argv: string[]) => {
    const lines: string[] = [];
    const code = runDraft(argv, { root, giftsPath, puzzlesDir, cwd: root }, (l) => lines.push(l));
    return { code, out: lines.join('\n') };
  };

  it('board: 보고서를 내고 아무 파일도 쓰지 않는다', () => {
    const r = run('board', 'plan.txt', '--grep', '코스트');
    expect(r.code).toBe(0);
    expect(r.out).toContain('판: 가짜 판 — 카드 16장, 4묶음');
    expect(r.out).toContain("'코스트': 5장");
    expect(readFileSync(join(puzzlesDir, '.gitkeep'), 'utf8')).toBe('');
  });

  it('--draft: 초안 JSON만 표준 출력으로', () => {
    const r = run('board', 'plan.txt', '--draft');
    expect(r.code).toBe(0);
    const p = JSON.parse(r.out) as Puzzle;
    expect(p.id).toBe('07-fake');
    expect(p.groups[1]!.predicate.strict).toEqual({ themePack: '팩' });
  });

  it('--out: 새 경로에는 쓰고, puzzles/ 안이면 거절하고 쓰지 않는다', () => {
    const bad = run('board', 'plan.txt', '--out', 'puzzles/07-fake.json');
    expect(bad.code).toBe(1);
    expect(bad.out).toContain('puzzles/ 안에는 쓰지 않는다');
    expect(existsSync(join(puzzlesDir, '07-fake.json'))).toBe(false);
    const ok = run('board', 'plan.txt', '--out', '07-fake.json');
    expect(ok.code).toBe(0);
    expect((JSON.parse(readFileSync(join(root, '07-fake.json'), 'utf8')) as Puzzle).no).toBe(1);
    expect(run('board', 'plan.txt', '--out', '07-fake.json').out).toContain('이미 있는 파일');
  });

  it('퍼즐 JSON을 읽으면 그 판정 조건으로 보고 자기 자신과는 비교하지 않는다', () => {
    writeFileSync(join(puzzlesDir, '07-fake.json'), JSON.stringify(draftPuzzle(board(), [])));
    const r = run('board', 'puzzles/07-fake.json');
    expect(r.code).toBe(0);
    expect(r.out).toContain('퍼즐 JSON의 판정 조건');
    expect(r.out).toContain('기존 세트 없음');
  });

  it('못 찾은 이름, 모르는 명령·인자는 종료 코드 1', () => {
    writeFileSync(join(root, 'bad.txt'), '없는이름');
    expect(run('board', 'bad.txt')).toMatchObject({ code: 1 });
    expect(run('board', 'bad.txt').out).toContain("오류: '없는이름': 찾지 못했다");
    expect(run('nope').code).toBe(1);
    expect(run('board', 'plan.txt', '--zzz').code).toBe(1);
    expect(run('board', 'nofile.txt').out).toContain('파일이 없다');
    writeFileSync(join(root, 'short.txt'), '가람\n나래');
    expect(run('board', 'short.txt', '--draft').out).toContain('4묶음 × 4장일 때만');
  });

  it('tags·slots와 판 보고서 9절: rawDir의 위키 스냅샷으로 강화판을 본다', () => {
    const g = gifts();
    g[12]!.descKo = '[편성 4번 인격 전용 효과] [Agility] 1 얻음';
    writeFileSync(giftsPath, JSON.stringify({ generatedAt: '2026-12-11', sources: [], gifts: g }));
    const raw = join(root, 'raw');
    mkdirSync(raw);
    writeFileSync(
      join(raw, 'wiki-egogift-2026-12-09.lua'),
      [
        '\t["Fake 12"] = { name = "Fake 12", desc = "[Effects apply only to #4 Deployed Identity]", tier = "EX" },',
        '\t["Fake 12+"] = { name = "Fake 12+", desc = "[Effects apply only to #4, #5 Deployed Identities]", tier = "EX" },',
      ].join('\n'),
    );
    const runRaw = (...argv: string[]) => {
      const lines: string[] = [];
      const code = runDraft(argv, { root, giftsPath, puzzlesDir, rawDir: raw, cwd: root }, (l) => lines.push(l));
      return { code, out: lines.join('\n') };
    };
    expect(runRaw('slots', '4').out).toContain('파도(EX) = Fake 12 [4번] — 강화하면 바뀜: 기본 4번 → +1 4·5번');
    expect(runRaw('tags', 'Agility').out).toContain('  얻음: 1장\n    파도(EX) = Fake 12');
    const board = runRaw('board', 'plan.txt').out;
    expect(board).toContain('== 9. 상태 효과·편성 번호');
    expect(board).toContain('파도[묶음 3] — 편성 기본 4번 → +1 4·5번');
    // 위키 스냅샷이 없으면 강화판 확인을 건너뛴다고 알린다
    expect(run('slots').out).toContain('위키 스냅샷이 없어');
  });

  it('find·pack·fusion·sets', () => {
    expect(run('find', '코스트').out).toContain("설명문에 '코스트': 5개");
    expect(run('find').code).toBe(1);
    expect(run('pack').out).toContain('팩: 4 / BokGak 5');
    expect(run('fusion').out).toContain('융합으로만 나오는 기프트 4개');
    expect(run('sets').out).toContain('기존 세트의 묶음 종류');
  });
});
