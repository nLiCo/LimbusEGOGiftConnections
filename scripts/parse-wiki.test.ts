import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { normalizeKey } from '../src/keys.ts';
import { parseFields, parseWikiEgoGift, stripWikiMarkup } from './parse-wiki.ts';

// 커밋된 스냅샷으로 검사한다. 네트워크는 쓰지 않는다.
const SNAPSHOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'raw', 'wiki-egogift-2026-12-09.lua');
const result = parseWikiEgoGift(readFileSync(SNAPSHOT, 'utf8'));
const byKey = new Map(result.gifts.map((g) => [normalizeKey(g.wikiKey), g]));
const get = (key: string) => {
  const g = byKey.get(normalizeKey(key));
  if (!g) throw new Error(`없음: ${key}`);
  return g;
};

describe('위키 스냅샷 2026-12-09', () => {
  it('기본 항목(강화판만 뺀 수, 다른 규칙 적용 전)이 700개 이상', () => {
    expect(result.stats.base).toBeGreaterThanOrEqual(700);
    expect(result.stats.base).toBe(result.stats.entries - result.stats.enhanced);
  });

  it('규칙 적용 후 개수가 고정값과 같다 (스냅샷을 바꾸면 다시 센다)', () => {
    expect(result.stats).toEqual({
      entries: 967, enhanced: 239, base: 728, legacy: 154, noTier: 93, mdTwin: 6, kept: 475,
    });
  });

  it.each([
    ['Fragment of Hellfire', 'IV', 'burn', 'lust'],
    ['Sundered Memory', 'IV', 'slash', 'pride'],
    ['Crystallized Blood', 'II', 'bleed', 'wrath'],
    ['Jolly Plushie', 'IV', 'poise', 'sloth'],
    ['Hot ‘n Juicy Drumstick (MD)', 'III', 'burn', 'wrath'],
  ])('표본 %s = %s / %s / %s', (key, tier, keyword, sin) => {
    expect(get(key)).toMatchObject({ tier, keyword, sin });
  });

  it('곧은 따옴표 키로도 찾는다', () => {
    expect(get("Hot 'n Juicy Drumstick (MD)").nameEn).toBe('Hot ‘n Juicy Drumstick');
  });

  it('Legacy 항목이 남지 않는다 (키 표시·구역 표시 둘 다)', () => {
    for (const g of result.gifts) {
      expect(g.wikiKey).not.toContain('(Legacy');
      expect(g.section).not.toContain('(Legacy');
    }
    // (Legacy) 구역 안에 있지만 키에는 표시가 없는 항목
    expect(byKey.has(normalizeKey('Entry Ticket'))).toBe(false);
    expect(byKey.has(normalizeKey('Golden Entry Ticket'))).toBe(false);
  });

  it('강화판·티어 없는 항목이 남지 않는다', () => {
    for (const g of result.gifts) expect(g.wikiKey).not.toMatch(/\+$/);
    expect(byKey.has(normalizeKey('Ebony Brooch'))).toBe(false);
  });

  it('(MD)판이 있으면 일반판을 버린다', () => {
    expect(byKey.has(normalizeKey('Sublimity'))).toBe(false);
    expect(get('Sublimity (MD)')).toMatchObject({ nameEn: 'Sublimity', keyword: 'slash' });
  });

  it('wikiKey와 nameEn이 정규화 후 유일하다 (T4 결합 키)', () => {
    const keys = result.gifts.map((g) => normalizeKey(g.wikiKey));
    const names = result.gifts.map((g) => normalizeKey(g.nameEn));
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it('wikiKey에서 " (MD)"를 뗀 값이 nameEn과 같다 (이름의 위키 표기 제거 확인)', () => {
    for (const g of result.gifts) expect(g.nameEn).toBe(g.wikiKey.replace(/ \(MD\)$/, ''));
    expect(get('Virtue - Zhi (智)').nameEn).toBe('Virtue - Zhi (智)');
  });

  it('설명에 위키 표기가 남지 않고 게임 문구의 꺾쇠는 남는다', () => {
    for (const g of result.gifts) {
      expect(g.descEn).not.toMatch(/\{\{|\}\}|<br|<\/?(?:i|b|span)\b|&quot;|''/);
      expect(g.descEn).not.toBe('');
    }
    expect(result.gifts.some((g) => g.descEn.includes('<Bloodfiend>'))).toBe(true);
  });
});

describe('parseWikiEgoGift (작은 입력)', () => {
  const lua = [
    'return {',
    '\t--MD1 / Test',
    '\t["A"] = { name = "A", desc = "Say \\"hi\\"<br>{{StatusEffect|Burn|d}}", sin = "wrath", tier = "I", cost = 100, category = "Burn", upgrade = 2 },',
    '\t["A+"] = { name = "A+", desc = "x", sin = "wrath", tier = "I", cost = 100, category = "Burn", imgname = "A" },',
    '\t["B"] = { name = "B", desc = "story", sin = "lust" },',
    '\t["C"] = { name = "C", desc = "plain", sin = "lust", tier = "II", category = "Bleed" },',
    '\t["C (MD)"] = { name = "C", desc = "md", sin = "lust", tier = "III", category = "Slash", imgname = "C 2" },',
    '--MD1 / Test (Legacy)',
    '\t["D"] = { name = "D", desc = "old", sin = "envy", tier = "I" },',
    '----Other',
    '\t["A (Legacy MD5)"] = { name = "A", desc = "old", sin = "wrath", tier = "I" },',
    '\t["E"] = { name = "E", desc = "e", sin = "pride", tier = "EX" },',
    '}',
  ].join('\r\n'); // CRLF로 받아도 같다

  const r = parseWikiEgoGift(lua);

  it('규칙대로 남기고 버린다', () => {
    expect(r.gifts.map((g) => g.wikiKey)).toEqual(['A', 'C (MD)', 'E']);
    expect(r.excluded).toEqual([
      { wikiKey: 'B', reason: 'noTier' },
      { wikiKey: 'D', reason: 'legacy' },
      { wikiKey: 'A (Legacy MD5)', reason: 'legacy' },
      { wikiKey: 'C', reason: 'mdTwin' },
    ]);
    expect(r.stats).toEqual({ entries: 8, enhanced: 1, base: 7, legacy: 2, noTier: 1, mdTwin: 1, kept: 3 });
  });

  it('필드를 변환한다', () => {
    expect(r.gifts[0]).toEqual({
      wikiKey: 'A', nameEn: 'A', tier: 'I', keyword: 'burn', sin: 'wrath', cost: 100,
      section: 'MD1 / Test', descEn: 'Say "hi"\nBurn',
    });
    expect(r.gifts[1]).toMatchObject({ keyword: 'slash', tier: 'III', cost: null, imgname: 'C 2' });
    expect(r.gifts[2]).toMatchObject({ keyword: 'none', tier: 'EX', section: 'Other' });
  });

  it('모르는 값은 기본값으로 넘기지 않고 오류를 낸다', () => {
    const one = (fields: string) => `return {\n["X"] = { name = "X", desc = "", ${fields} },\n}`;
    expect(() => parseWikiEgoGift(one('sin = "wrath", tier = "VI"'))).toThrow(/티어/);
    expect(() => parseWikiEgoGift(one('sin = "red", tier = "I"'))).toThrow(/죄악/);
    expect(() => parseWikiEgoGift(one('sin = "wrath", tier = "I", category = "Fire"'))).toThrow(/키워드/);
    expect(() => parseWikiEgoGift('return {\n["X"] = oops\n}')).toThrow(/2행/);
  });
});

describe('parseFields', () => {
  it('문자열 안의 쉼표·등호·이스케이프를 필드로 오해하지 않는다', () => {
    expect(parseFields(' name = "a, b = c", desc = "x \\"y\\"", cost = 5, status1= "Sinking" ')).toEqual({
      name: 'a, b = c', desc: 'x "y"', cost: '5', status1: 'Sinking',
    });
  });
});

describe('stripWikiMarkup', () => {
  it('상태 효과 틀을 이름만 남긴다', () => {
    expect(stripWikiMarkup('Inflict 2 {{StatusEffect|Offense Level Up|b}} and {{StatusEffect|Ammo|r}}'))
      .toBe('Inflict 2 Offense Level Up and Ammo');
  });

  it('줄바꿈·서식 태그·엔티티를 처리한다', () => {
    expect(stripWikiMarkup("A <br><br> &quot;''Quote''&quot;<br><i><span style='color:#a16a3b'>'R</span></i>"))
      .toBe('A\n\n"Quote"\n\'R');
  });

  it('굵게 표시와 <b>를 벗긴다', () => {
    expect(stripWikiMarkup("Virtue - Zhi ('''智''')")).toBe('Virtue - Zhi (智)');
    expect(stripWikiMarkup('Book [<b>本國劍譜</b>]')).toBe('Book [本國劍譜]');
  });

  it('게임 문구의 꺾쇠는 남긴다', () => {
    expect(stripWikiMarkup('If there is a <Bloodfiend> or <Mechanical Amalgam>'))
      .toBe('If there is a <Bloodfiend> or <Mechanical Amalgam>');
  });
});
