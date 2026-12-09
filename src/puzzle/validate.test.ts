import { describe, expect, it } from 'vitest';
import type { Condition, Gift } from '../types.ts';
import { basePuzzle, clone, fakeGifts, key } from './testkit.ts';
import { countPartitions, makeSnapshot, matchesCondition, validatePuzzle } from './validate.ts';

const gift = (over: Partial<Gift> = {}): Gift => ({ ...fakeGifts()[0]!, ...over });
/** 규칙 1~6 결과만 본다. 스냅샷이 없는 퍼즐도 이 규칙들은 따로 확인할 수 있다. */
const check16 = (...args: Parameters<typeof validatePuzzle>): ReturnType<typeof validatePuzzle> => {
  const r = validatePuzzle(...args);
  const errors = r.errors.filter((e) => e.rule <= 6);
  return { ...r, errors, ok: errors.length === 0 };
};
const ruleNumbers = (r: ReturnType<typeof validatePuzzle>): number[] => r.errors.map((e) => e.rule);

describe('matchesCondition', () => {
  it('빈 조건 키는 보지 않고, 여러 키는 AND로 본다', () => {
    const g = gift({ keyword: 'burn', tier: 'II' });
    expect(matchesCondition(g, { keyword: 'burn', tier: 'II' })).toBe(true);
    expect(matchesCondition(g, { keyword: 'burn', tier: 'III' })).toBe(false);
  });

  it('keyword / notKeyword', () => {
    const g = gift({ keyword: 'none' });
    expect(matchesCondition(g, { keyword: 'none' })).toBe(true);
    expect(matchesCondition(g, { notKeyword: 'none' })).toBe(false);
    expect(matchesCondition(g, { notKeyword: 'burn' })).toBe(true);
  });

  it('tierMin·tierMax는 I<II<III<IV<V 순서로 비교하고 EX는 어느 쪽도 만족하지 않는다', () => {
    const ex = gift({ tier: 'EX' });
    expect(matchesCondition(ex, { tierMin: 'I' })).toBe(false);
    expect(matchesCondition(ex, { tierMax: 'V' })).toBe(false);
    expect(matchesCondition(ex, { tierMin: 'I', tierMax: 'V' })).toBe(false);
    expect(matchesCondition(ex, { tier: 'EX' })).toBe(true);
    const iii = gift({ tier: 'III' });
    expect(matchesCondition(iii, { tierMin: 'III' })).toBe(true);
    expect(matchesCondition(iii, { tierMin: 'IV' })).toBe(false);
    expect(matchesCondition(iii, { tierMax: 'III' })).toBe(true);
    expect(matchesCondition(iii, { tierMax: 'II' })).toBe(false);
    expect(matchesCondition(gift({ tier: 'V' }), { tierMin: 'IV', tierMax: 'V' })).toBe(true);
    expect(matchesCondition(gift({ tier: 'I' }), { tierMin: 'II' })).toBe(false);
  });

  it('nameHas는 nameKo에 글자 그대로 들어 있는지만 본다', () => {
    const g = gift({ nameKo: '붉은 열쇠', nameEn: 'Red Key' });
    expect(matchesCondition(g, { nameHas: '열쇠' })).toBe(true);
    expect(matchesCondition(g, { nameHas: '열 쇠' })).toBe(false);
    expect(matchesCondition(g, { nameHas: 'Key' })).toBe(false);
  });

  it('themePack은 기프트의 themePacks 중 하나와 같으면 만족하고, 값이 없는 기프트는 만족하지 않는다', () => {
    expect(matchesCondition(gift({ themePacks: ['가짜팩'] }), { themePack: '가짜팩' })).toBe(true);
    expect(matchesCondition(gift({ themePacks: ['가짜팩'] }), { themePack: '다른팩' })).toBe(false);
    expect(matchesCondition(gift({ themePacks: ['가짜팩', '가짜팩 BokGak'] }), { themePack: '가짜팩 BokGak' })).toBe(true);
    expect(matchesCondition(gift({ themePacks: ['가짜팩 BokGak'] }), { themePack: '가짜팩' })).toBe(false); // 부분 일치 아님
    expect(matchesCondition(gift({ themePacks: [] }), { themePack: '가짜팩' })).toBe(false);
    expect(matchesCondition(gift(), { themePack: '가짜팩' })).toBe(false);
  });

  it('themePack은 앞뒤 공백을 무시한다 (D-016)', () => {
    expect(matchesCondition(gift({ themePacks: ['감정 앞에 게으른 것 '] }), { themePack: '감정 앞에 게으른 것' })).toBe(true);
    expect(matchesCondition(gift({ themePacks: ['감정 앞에 게으른 것'] }), { themePack: ' 감정 앞에 게으른 것 ' })).toBe(true);
  });

  it('fusionOnly', () => {
    expect(matchesCondition(gift({ fusionOf: [1, 2] }), { fusionOnly: true })).toBe(true);
    expect(matchesCondition(gift(), { fusionOnly: true })).toBe(false);
    expect(matchesCondition(gift(), { fusionOnly: false })).toBe(true);
    expect(matchesCondition(gift({ fusionOf: [1, 2] }), { fusionOnly: false })).toBe(false);
  });

  it('members는 wikiKey를 normalizeKey로 비교한다', () => {
    const g = gift({ wikiKey: 'Rosa’s Gift' });
    expect(matchesCondition(g, { members: ["rosa's gift"] })).toBe(true);
    expect(matchesCondition(g, { members: ['Other'] })).toBe(false);
  });
});

describe('countPartitions', () => {
  it('모든 기프트가 모든 자리에 들어가면 16!/(4!^4) = 63,063,000', () => {
    expect(countPartitions(Array(16).fill(0b1111))).toBe(63_063_000);
  });
  it('자리마다 정확히 4개씩만 가능하면 1', () => {
    const masks = [...Array(4).fill(0b0001), ...Array(4).fill(0b0010), ...Array(4).fill(0b0100), ...Array(4).fill(0b1000)];
    expect(countPartitions(masks)).toBe(1);
  });
  it('들어갈 자리가 없는 기프트가 있으면 0', () => {
    const masks = Array(16).fill(0b1111);
    masks[3] = 0;
    expect(countPartitions(masks)).toBe(0);
  });
  it('한 자리에 5개가 몰리면 0', () => {
    const masks = [...Array(5).fill(0b0001), ...Array(4).fill(0b0010), ...Array(4).fill(0b0100), ...Array(3).fill(0b1000)];
    expect(countPartitions(masks)).toBe(0);
  });
  it('두 자리가 같은 8개를 받으면 C(8,4) = 70', () => {
    const masks = [...Array(4).fill(0b0001), ...Array(4).fill(0b0010), ...Array(8).fill(0b1100)];
    expect(countPartitions(masks)).toBe(70);
  });
});

describe('validatePuzzle: 기준 퍼즐', () => {
  it('정답이 하나이고 의도한 답이면 통과한다', () => {
    const r = check16(basePuzzle(), fakeGifts());
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.rules1to6Ok).toBe(true);
    expect(r.resolved?.map((g) => g.map((x) => x.id))).toEqual([
      [9000, 9001, 9002, 9003],
      [9004, 9005, 9006, 9007],
      [9008, 9009, 9010, 9011],
      [9012, 9013, 9014, 9015],
    ]);
  });

  it('스냅샷이 없으면 규칙 7 실패다. 규칙 1~6은 통과하므로 --stamp로 찍을 수 있다', () => {
    const r = validatePuzzle(basePuzzle(), fakeGifts());
    expect(r.ok).toBe(false);
    expect(r.rules1to6Ok).toBe(true);
    expect(ruleNumbers(r)).toEqual([7]);
    expect(r.errors[0]!.message).toContain('--stamp');
  });
});

describe('validatePuzzle: 규칙 1 (기프트 찾기)', () => {
  it('wikiKey를 못 찾으면 실패한다', () => {
    const p = basePuzzle();
    p.groups[2]!.members[0] = 'No Such Gift';
    const r = check16(p, fakeGifts());
    expect(r.ok).toBe(false);
    expect(r.errors[0]!.rule).toBe(1);
    expect(r.errors[0]!.message).toContain('No Such Gift');
    expect(r.resolved).toBeNull();
  });

  it('대소문자·둥근 따옴표·앞뒤 공백 차이는 같은 키로 본다', () => {
    const gifts = fakeGifts();
    gifts[5]!.wikiKey = 'Fake O’Gift 5';
    const p = basePuzzle();
    p.groups[1]!.members[1] = " fake o'gift 5 ";
    p.groups[1]!.predicate = { strict: { members: [...p.groups[1]!.members] } };
    const r = check16(p, gifts);
    expect(r.errors).toEqual([]);
  });

  it('데이터에서 정규화한 키가 둘 이상 걸리면 실패한다', () => {
    const gifts = fakeGifts();
    gifts[15]!.wikiKey = 'fake gift 3';
    const r = check16(basePuzzle(), gifts);
    expect(ruleNumbers(r)).toContain(1);
    expect(r.errors.find((e) => e.rule === 1)!.message).toContain('둘 이상');
  });

  it('같은 기프트가 두 번 들어가면 실패한다', () => {
    const p = basePuzzle();
    p.groups[3]!.members[0] = key(0);
    const r = check16(p, fakeGifts());
    expect(ruleNumbers(r)).toContain(1);
    expect(r.errors.find((e) => e.rule === 1)!.message).toContain('중복');
  });

  it('묶음이 4개가 아니거나 members가 4개가 아니면 실패한다', () => {
    const three = basePuzzle();
    three.groups.pop();
    expect(check16(three, fakeGifts()).errors[0]!.rule).toBe(1);
    const five = basePuzzle();
    five.groups[0]!.members.push(key(4));
    expect(check16(five, fakeGifts()).errors[0]!.rule).toBe(1);
  });

  it('predicate.members에 데이터에 없는 키가 있으면 실패한다', () => {
    const p = basePuzzle();
    p.groups[1]!.predicate.loose = { members: [...p.groups[1]!.members, 'Typo Key'] };
    const r = check16(p, fakeGifts());
    expect(ruleNumbers(r)).toContain(1);
    expect(r.errors.find((e) => e.rule === 1)!.message).toContain('Typo Key');
  });

  it('predicate가 없거나 조건이 비어 있으면 실패한다', () => {
    const p = basePuzzle();
    p.groups[0]!.predicate = { strict: {} };
    expect(ruleNumbers(check16(p, fakeGifts()))).toContain(1);
    const q = basePuzzle();
    // @ts-expect-error 일부러 predicate를 지운다
    delete q.groups[0]!.predicate;
    expect(ruleNumbers(check16(q, fakeGifts()))).toContain(1);
  });
});

describe('validatePuzzle: 모양이 틀린 JSON', () => {
  const cases: [string, (p: any) => void][] = [
    ['members에 숫자', (p) => { p.groups[0].members = [1, 2, 3, 4]; }],
    ['groups에 null', (p) => { p.groups[1] = null; }],
    ['strict가 null', (p) => { p.groups[0].predicate.strict = null; }],
    ['predicate.members가 문자열', (p) => { p.groups[1].predicate.strict = { members: 'Fake Gift 4' }; }],
    ['loose가 null', (p) => { p.groups[1].predicate.loose = null; }],
    ['snapshot 값이 null', (p) => { p.snapshot = { [key(0)]: null }; }],
    ['groups가 객체', (p) => { p.groups = {}; }],
    ['level이 범위 밖(4)', (p) => { p.groups[0].level = 4; }],
    ['level이 문자열', (p) => { p.groups[0].level = '1'; }],
    ['level이 없음', (p) => { delete p.groups[0].level; }],
  ];
  for (const [name, mutate] of cases) {
    it(`${name}이면 예외 없이 규칙 1 실패로 돌려준다`, () => {
      const p = basePuzzle();
      mutate(p);
      const r = check16(p, fakeGifts());
      expect(r.ok).toBe(false);
      expect(r.errors[0]!.rule).toBe(1);
    });
  }
});

describe('validatePuzzle: 조건 값 오타', () => {
  const bad: [string, string, unknown][] = [
    ['keyword', '키워드 이름 오타', 'burm'],
    ['keyword', '키워드가 숫자', 3],
    ['notKeyword', '키워드 이름 오타', 'bleeding'],
    ['tier', '티어 범위 밖', 'VI'],
    ['tier', '티어 소문자', 'iv'],
    ['tierMin', '티어 범위 밖', 'VI'],
    ['tierMin', 'EX는 대소 비교에 못 쓴다', 'EX'],
    ['tierMax', 'EX는 대소 비교에 못 쓴다', 'EX'],
    ['nameHas', '빈 문자열', ''],
    ['nameHas', '문자열이 아님', 3],
    ['themePack', '빈 문자열', ''],
    ['themePack', '공백만', '  '],
    ['nameHas', '공백만', ' '],
    ['fusionOnly', '불리언이 아님', 'true'],
    ['members', '빈 배열', []],
  ];
  for (const [field, why, value] of bad) {
    for (const which of ['strict', 'loose'] as const) {
      it(`${which}.${field}: ${why} (${JSON.stringify(value)})이면 규칙 1 실패로 키 이름을 알려 준다`, () => {
        const p = basePuzzle() as any;
        p.groups[1].predicate[which] = { [field]: value };
        const r = validatePuzzle(p, fakeGifts());
        const e = r.errors.find((x) => x.rule === 1 && x.message.includes(field));
        expect(e, JSON.stringify(r.errors)).toBeDefined();
        expect(e!.message).toContain(`묶음 1`);
      });
    }
  }

  it('올바른 값은 모두 받아들인다', () => {
    const p = basePuzzle();
    p.groups[0]!.predicate.strict = { keyword: 'burn', notKeyword: 'none', tierMin: 'I', tierMax: 'V', fusionOnly: false };
    p.groups[3]!.predicate.strict = { tier: 'EX' };
    const r = check16(p, fakeGifts());
    expect(r.errors.filter((e) => e.rule === 1)).toEqual([]);
  });
});

describe('validatePuzzle: level', () => {
  it('level이 겹쳐도 된다 (2|2|2|3 같은 어려운 세트). 경고도 없다', () => {
    const p = basePuzzle();
    [0, 1, 2, 3].forEach((_, i) => (p.groups[i]!.level = ([2, 2, 2, 3] as const)[i]!));
    const r = check16(p, fakeGifts());
    expect(r.errors).toEqual([]);
    expect(r.warnings.filter((w) => w.includes('level'))).toEqual([]);
  });
});

describe('validatePuzzle: 규칙 2·3 (4분할이 하나)', () => {
  it('엄격 조건으로 정답이 둘 이상이면 실패한다', () => {
    const p = basePuzzle();
    const pool = [...p.groups[2]!.members, ...p.groups[3]!.members];
    p.groups[2]!.predicate = { strict: { members: pool } };
    p.groups[3]!.predicate = { strict: { members: pool } };
    const r = check16(p, fakeGifts());
    expect(r.ok).toBe(false);
    const e = r.errors.find((x) => x.rule === 2)!;
    expect(e.message).toContain('70');
  });

  it('엄격은 하나인데 느슨 조건으로 둘이 되면 실패한다 (규칙 3)', () => {
    const p = basePuzzle();
    p.groups[0]!.predicate.loose = { members: [...p.groups[0]!.members, key(4)] };
    p.groups[1]!.predicate.loose = { members: [...p.groups[1]!.members, key(3)] };
    const r = check16(p, fakeGifts());
    expect(ruleNumbers(r)).toEqual([3]);
    expect(r.errors[0]!.message).toContain('2');
  });

  it('정답이 하나여도 의도한 답이 아니면 실패한다', () => {
    const p = basePuzzle();
    // 0번과 4번을 맞바꿔 적는다. 조건으로 정해지는 유일한 답은 원래 배치다.
    p.groups[0]!.members[0] = key(4);
    p.groups[1]!.members[0] = key(0);
    const r = check16(p, fakeGifts());
    expect(ruleNumbers(r)).toContain(2);
    expect(r.errors.find((e) => e.rule === 2)!.message).toContain('의도');
  });

  it('조건을 만족하는 4분할이 없으면 실패한다', () => {
    const p = basePuzzle();
    p.groups[0]!.predicate = { strict: { keyword: 'bleed' } };
    const r = check16(p, fakeGifts());
    expect(ruleNumbers(r)).toContain(2);
  });

  it('EX는 tierMin·tierMax 조건을 만족하지 않아 의도한 답이 깨진다', () => {
    const gifts = fakeGifts();
    gifts[15]!.tier = 'EX';
    const p = basePuzzle();
    p.groups[3]!.predicate = { strict: { tierMin: 'V' } };
    const r = check16(p, gifts);
    expect(r.ok).toBe(false);
    expect(ruleNumbers(r)).toContain(2);
    const ok = basePuzzle();
    ok.groups[3]!.predicate = { strict: { tierMin: 'V' } };
    expect(check16(ok, fakeGifts()).errors).toEqual([]);
  });

  it('loose를 안 쓰면 strict와 같다', () => {
    const p = basePuzzle();
    delete p.groups[1]!.predicate.loose;
    expect(check16(p, fakeGifts()).errors).toEqual([]);
  });
});

describe('validatePuzzle: 규칙 4·5·6 (우연한 겹침)', () => {
  it('티어가 정확히 4개 겹치는데 의도한 묶음이 아니면 실패한다', () => {
    const gifts = fakeGifts();
    gifts[4]!.tier = 'II'; // II: 1, 2, 4, 6
    const r = check16(basePuzzle(), gifts);
    expect(ruleNumbers(r)).toEqual([4]);
    expect(r.errors[0]!.message).toContain('티어 II');
  });

  it('키워드가 정확히 4개 겹치는데 의도한 묶음이 아니면 실패한다', () => {
    const gifts = fakeGifts();
    gifts[7]!.keyword = 'bleed'; // bleed: 4, 5, 7, 15
    const r = check16(basePuzzle(), gifts);
    expect(ruleNumbers(r)).toEqual([4]);
    expect(r.errors[0]!.message).toContain('bleed');
  });

  it('무키워드(none)도 하나의 값으로 센다', () => {
    const gifts = fakeGifts();
    gifts[11]!.keyword = 'none';
    gifts[12]!.keyword = 'none'; // none: 11, 12, 13, 14
    const r = check16(basePuzzle(), gifts);
    expect(ruleNumbers(r)).toEqual([4]);
    expect(r.errors[0]!.message).toContain('none');
  });

  it('정확히 4개 겹치지만 의도한 묶음과 같으면 괜찮다', () => {
    // 기준 퍼즐의 화상(0~3)과 티어 V(12~15)가 이미 그렇다.
    expect(check16(basePuzzle(), fakeGifts()).errors).toEqual([]);
  });

  it('5개 이상 겹치는 건 괜찮다', () => {
    const gifts = fakeGifts();
    gifts[5]!.tier = 'V'; // V: 5, 12, 13, 14, 15 (5번은 members 묶음에만 들어갈 수 있다)
    const r = check16(basePuzzle(), gifts);
    expect(r.errors).toEqual([]);
  });

  it('겹침 4개가 의도한 묶음 하나와 순서만 달라도 같은 것으로 본다', () => {
    const p = basePuzzle();
    p.groups[0]!.members = [key(3), key(2), key(1), key(0)];
    expect(check16(p, fakeGifts()).errors).toEqual([]);
  });

  it('죄악 속성이 4개 겹치면 경고만 한다', () => {
    const gifts = fakeGifts();
    gifts[14]!.sin = 'wrath'; // wrath: 0, 1, 4, 14
    const r = check16(basePuzzle(), gifts);
    expect(r.ok).toBe(true);
    expect(r.warnings.some((w) => w.includes('wrath'))).toBe(true);
  });
});

describe('validatePuzzle: 규칙 7 (스냅샷)', () => {
  const stamped = () => {
    const p = basePuzzle();
    const r = validatePuzzle(p, fakeGifts());
    p.verifiedAt = '2026-12-09';
    p.snapshot = makeSnapshot(r.resolved!.flat());
    return p;
  };

  it('현재값과 같으면 통과하고 스냅샷 경고도 없다', () => {
    const r = validatePuzzle(stamped(), fakeGifts());
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it('키워드만 바뀌어도 실패하고 바뀐 필드를 출력한다', () => {
    const gifts = fakeGifts();
    gifts[6]!.keyword = 'slash'; // 규칙 2·3·4에는 걸리지 않는 변경 (6번은 members 묶음)
    const r = validatePuzzle(stamped(), gifts);
    expect(r.ok).toBe(false);
    expect(r.rules1to6Ok).toBe(true);
    expect(ruleNumbers(r)).toEqual([7]);
    expect(r.errors[0]!.message).toContain(key(6));
    expect(r.errors[0]!.message).toContain('keyword');
    expect(r.errors[0]!.message).toContain('tremor');
    expect(r.errors[0]!.message).toContain('slash');
  });

  it('한국어 이름만 바뀌어도 실패한다', () => {
    const gifts = fakeGifts();
    gifts[6]!.nameKo = '바뀐이름';
    const r = validatePuzzle(stamped(), gifts);
    expect(ruleNumbers(r)).toEqual([7]);
    expect(r.errors[0]!.message).toContain('nameKo');
    expect(r.errors[0]!.message).toContain('바뀐이름');
  });

  it('티어만 바뀌어도 실패한다', () => {
    const gifts = fakeGifts();
    gifts[6]!.tier = 'III';
    const r = validatePuzzle(stamped(), gifts);
    expect(ruleNumbers(r)).toEqual([7]);
    expect(r.errors[0]!.message).toContain('tier');
  });

  it('스냅샷에 빠진 기프트나 퍼즐에 없는 기프트가 있으면 실패한다', () => {
    const missing = stamped();
    delete missing.snapshot![key(3)];
    expect(ruleNumbers(validatePuzzle(missing, fakeGifts()))).toEqual([7]);
    const extra = stamped();
    extra.snapshot!['Not In Puzzle'] = { tier: 'I', keyword: 'none', nameKo: 'x' };
    expect(ruleNumbers(validatePuzzle(extra, fakeGifts()))).toEqual([7]);
  });

  it('스냅샷 키는 정규화해서 찾는다', () => {
    const p = stamped();
    p.snapshot = Object.fromEntries(Object.entries(p.snapshot!).map(([k, v]) => [k.toUpperCase(), v]));
    expect(validatePuzzle(p, fakeGifts()).errors).toEqual([]);
  });

  it('데이터 변경으로 라벨 조건이 깨지면 규칙 2로 실패한다', () => {
    const gifts = fakeGifts();
    gifts[0]!.keyword = 'bleed';
    const r = validatePuzzle(stamped(), gifts);
    expect(r.ok).toBe(false);
    expect(ruleNumbers(r)).toContain(2);
    expect(r.rules1to6Ok).toBe(false);
  });
});

describe('makeSnapshot', () => {
  it('canonical wikiKey를 키로, 티어·키워드·nameKo를 값으로 담는다', () => {
    const snap = makeSnapshot(fakeGifts().slice(0, 2));
    expect(snap).toEqual({
      'Fake Gift 0': { tier: 'I', keyword: 'burn', nameKo: '가짜0' },
      'Fake Gift 1': { tier: 'II', keyword: 'burn', nameKo: '가짜1' },
    });
  });
});

describe('Condition 타입 사용 확인', () => {
  it('Condition 객체를 변형 없이 읽는다', () => {
    const c: Condition = { keyword: 'burn' };
    const before = clone(c);
    matchesCondition(gift(), c);
    expect(c).toEqual(before);
  });
});
