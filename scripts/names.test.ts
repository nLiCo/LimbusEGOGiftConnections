import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildGiftNames,
  buildThemePacks,
  parseLocalizeJson,
  resolveGiftId,
  type LocalizeFile,
} from './names.ts';

// 손으로 만든 가짜 데이터다. 실제 클라이언트 텍스트가 아니다.
function file(lang: 'KR' | 'EN', name: string, list: [number, string, string?][]): LocalizeFile {
  return {
    lang,
    file: name,
    dataList: list.map(([id, n, desc]) => ({ id, name: n, desc: desc ?? `${n} 설명` })),
  };
}

describe('parseLocalizeJson', () => {
  it('UTF-8 BOM을 벗기고 읽는다', () => {
    const text = '﻿{"dataList":[{"id":1,"name":"가","desc":"나"}]}';
    expect(parseLocalizeJson(text)).toEqual([{ id: 1, name: '가', desc: '나' }]);
  });

  it('dataList가 비었거나 없으면 빈 배열이다', () => {
    expect(parseLocalizeJson('{"dataList":[]}')).toEqual([]);
    expect(parseLocalizeJson('{}')).toEqual([]);
  });
});

describe('buildGiftNames', () => {
  it('KR·EN을 id로 묶어 nameKo·nameEn·descKo를 만든다', () => {
    const { gifts } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가', '가 설명']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'Alpha']]),
    ]);
    expect(gifts).toEqual([{ id: 9001, nameKo: '가', nameEn: 'Alpha', descKo: '가 설명' }]);
  });

  it('강화판 ID(10000 이상)는 버린다', () => {
    const { gifts } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가'], [19001, '가+'], [29001, '가++']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'Alpha'], [19001, 'Alpha+'], [29001, 'Alpha++']]),
    ]);
    expect(gifts.map((g) => g.id)).toEqual([9001]);
  });

  it('MirrorDungeon 파일이 EGOgift.json보다 우선한다', () => {
    const { gifts } = buildGiftNames([
      file('EN', 'EGOgift.json', [[9001, '틀린 이름']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'Alpha']]),
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가']]),
    ]);
    expect(gifts[0]?.nameEn).toBe('Alpha');
  });

  it('MirrorDungeon 파일이 StoryDungeon 파일보다 우선한다', () => {
    const { gifts } = buildGiftNames([
      file('EN', 'EGOgift_StoryDungeon.json', [[1052, 'Story Name']]),
      file('EN', 'EGOgift_MirrorDungeon-X.json', [[1052, 'Mirror Name']]),
      file('KR', 'EGOgift_StoryDungeon.json', [[1052, '가']]),
    ]);
    expect(gifts[0]?.nameEn).toBe('Mirror Name');
  });

  it('EGOgift로 시작하지 않는 파일은 무시한다', () => {
    const { gifts } = buildGiftNames([
      file('KR', 'EgoGiftCategory.json', [[1, '카테고리']]),
      file('EN', 'EgoGiftCategory.json', [[1, 'Category']]),
    ]);
    expect(gifts).toEqual([]);
  });

  it('같은 순위의 두 파일이 한 ID에서 다르면 경고하고 먼저 정렬되는 쪽을 쓴다', () => {
    const { gifts, warnings } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가']]),
      file('EN', 'EGOgift_MirrorDungeon_2.json', [[9001, 'Second']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'First']]),
    ]);
    expect(gifts[0]?.nameEn).toBe('First');
    expect(warnings.some((w) => w.includes('9001'))).toBe(true);
  });

  it('같은 순위에서 값이 같으면 경고하지 않는다', () => {
    const { warnings } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'Same']]),
      file('EN', 'EGOgift_MirrorDungeon_2.json', [[9001, 'Same']]),
    ]);
    expect(warnings).toEqual([]);
  });

  it('한국어 파일에 없는 ID는 내지 않고 missingKo에 모은다', () => {
    const { gifts, missingKo } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'Alpha']]),
      file('EN', 'EGOgift.json', [[1017, '번역 안 된 이름']]),
    ]);
    expect(gifts.map((g) => g.id)).toEqual([9001]);
    expect(missingKo).toEqual([1017]);
  });

  it('영어 파일에 없는 ID는 내지 않고 missingEn에 모은다', () => {
    const { gifts, missingEn } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가'], [9002, '나']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'Alpha']]),
    ]);
    expect(gifts.map((g) => g.id)).toEqual([9001]);
    expect(missingEn).toEqual([9002]);
  });

  it('ID 오름차순으로 낸다', () => {
    const { gifts } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9003, '다'], [9001, '가'], [1052, '나']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9003, 'C'], [9001, 'A'], [1052, 'B']]),
    ]);
    expect(gifts.map((g) => g.id)).toEqual([1052, 9001, 9003]);
  });

  it('이름 값은 앞뒤 공백까지 그대로 둔다', () => {
    const { gifts } = buildGiftNames([
      file('KR', 'EGOgift_MirrorDungeon.json', [[9001, '가 ']]),
      file('EN', 'EGOgift_MirrorDungeon.json', [[9001, 'A']]),
    ]);
    expect(gifts[0]?.nameKo).toBe('가 ');
  });
});

describe('buildThemePacks', () => {
  it('id → 한국어 이름 표를 만든다 (값은 그대로)', () => {
    expect(
      buildThemePacks([
        { id: 1101, name: '헬스치킨' },
        { id: 1309, name: '감정 앞에 게으른 것 ' },
      ]),
    ).toEqual({ '1101': '헬스치킨', '1309': '감정 앞에 게으른 것 ' });
  });
});

describe('resolveGiftId', () => {
  const g = (id: number, nameEn: string) => ({ id, nameKo: '가', nameEn, descKo: '' });

  it('따옴표 정규화·대소문자 무시로 찾는다', () => {
    const gifts = [g(9001, 'Hellterfly’s Dream')];
    expect(resolveGiftId(gifts, "hellterfly's dream")).toBe(9001);
  });

  it('없으면 undefined', () => {
    expect(resolveGiftId([g(9001, 'A')], 'B')).toBeUndefined();
  });

  it('9xxx와 그 밖의 ID가 같이 걸리면 9xxx를 쓴다', () => {
    expect(resolveGiftId([g(1052, 'Drumstick'), g(9701, 'Drumstick')], 'drumstick')).toBe(9701);
  });

  it('9xxx가 없고 하나만 걸리면 그 ID를 쓴다', () => {
    expect(resolveGiftId([g(1005, 'Ebony Brooch')], 'Ebony Brooch')).toBe(1005);
  });

  it('9xxx 없이 둘 이상 걸리면 던진다', () => {
    const gifts = [g(1021, 'A Sign'), g(1022, 'A Sign')];
    expect(() => resolveGiftId(gifts, 'a sign')).toThrow(/1021.*1022/);
  });

  it('9xxx가 둘 이상 걸려도 던진다', () => {
    const gifts = [g(9001, 'Dup'), g(9002, 'Dup')];
    expect(() => resolveGiftId(gifts, 'dup')).toThrow(/9001.*9002/);
  });
});

// 커밋된 추출본으로 하는 표본 확인. data/cache/는 읽지 않는다.
describe('커밋된 추출본 data/raw/localize-*.json', () => {
  const rawDir = new URL('../data/raw/', import.meta.url);
  const names = readdirSync(rawDir).filter((f) => /^localize-[0-9a-f]+\.json$/.test(f));

  it('하나만 있다', () => {
    expect(names).toHaveLength(1);
  });

  const extract = JSON.parse(readFileSync(new URL(names[0] ?? 'missing', rawDir), 'utf8')) as {
    gifts: { id: number; nameKo: string; nameEn: string; descKo: string }[];
    themePacks: Record<string, string>;
  };

  it('Blood, Sweat, and Tears → 9015 → 고혈', () => {
    const id = resolveGiftId(extract.gifts, 'Blood, Sweat, and Tears');
    expect(id).toBe(9015);
    expect(extract.gifts.find((x) => x.id === id)?.nameKo).toBe('고혈');
  });

  it('White Gossypium → 9020 → 흰 목화', () => {
    const id = resolveGiftId(extract.gifts, 'White Gossypium');
    expect(id).toBe(9020);
    expect(extract.gifts.find((x) => x.id === id)?.nameKo).toBe('흰 목화');
  });

  it('테마팩 1101은 헬스치킨', () => {
    expect(extract.themePacks['1101']).toBe('헬스치킨');
  });

  it('강화판 ID가 없다', () => {
    expect(extract.gifts.every((x) => x.id < 10000)).toBe(true);
  });
});
