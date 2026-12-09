import { describe, expect, it } from 'vitest';
import {
  buildNameIndex,
  buildNameIndexReport,
  extractThemePackInfo,
  fusionText,
  packsByMember,
  parseEgoGiftList,
  parseFusionRecipes,
  parseThemePackInfo,
  parseThemePackSnapshot,
  resolveThemePacks,
  segmentIngredients,
} from './parse-sources.ts';

// ---- 가짜 위키 기프트 이름 ----
const g = (wikiKey: string, nameEn = wikiKey.replace(/ \(MD\)$/, '')) => ({ wikiKey, nameEn });
const INDEX = buildNameIndex([
  g('Once, A Blessing'),
  g('Blood, Sweat, and Tears'),
  g('Reverberation'),
  g('Pink Petals'),
  g('Rusted Hilt (MD)'),
  g('Broken Blade'),
  g('Ash'),
  g('Ash Tree'),
  g('Tree'),
  g('Hot ‘n Juicy Drumstick (MD)'),
  g('Needle & Thread'),
]);

describe('buildNameIndex', () => {
  it('wikiKey와 (MD) 없는 이름 둘 다로 찾는다', () => {
    expect(INDEX.get('rusted hilt')).toBe('Rusted Hilt (MD)');
    expect(INDEX.get('rusted hilt (md)')).toBe('Rusted Hilt (MD)');
    expect(INDEX.get("hot 'n juicy drumstick")).toBe('Hot ‘n Juicy Drumstick (MD)');
  });

  it('서로 다른 기프트가 같은 이름에 걸리면 던지지 않고 그 이름만 빼고 보고한다', () => {
    const r = buildNameIndexReport([g('Twin (MD)', 'Twin'), g('Twin'), g('Solo')]);
    expect(r.collisions).toEqual([{ name: 'twin', wikiKeys: ['Twin (MD)', 'Twin'] }]);
    expect(r.index.get('twin')).toBeUndefined();
    expect(r.index.get('twin (md)')).toBe('Twin (MD)'); // 겹치지 않는 이름은 그대로
    expect(r.index.get('solo')).toBe('Solo');
  });
});

describe('fusionText', () => {
  it('레시피 머리말을 벗긴다 (<br> 앞뒤 공백 유무와 상관없이)', () => {
    expect(fusionText("'''Fuse E.G.O Gifts:''' <br> A, and B")).toBe('A, and B');
    expect(fusionText("'''Fuse E.G.O Gifts:'''<br>A, B")).toBe('A, B');
  });

  it('융합이 아니면 undefined', () => {
    expect(fusionText('[[Ardor Blossom Moth]]')).toBeUndefined();
    expect(fusionText("Hell's Chicken")).toBeUndefined();
    expect(fusionText(undefined)).toBeUndefined();
  });
});

describe('segmentIngredients', () => {
  it('이름 안의 쉼표·and를 구분자로 자르지 않는다', () => {
    expect(segmentIngredients('Once, A Blessing, Reverberation, Pink Petals', INDEX))
      .toEqual({ ok: true, members: ['Once, A Blessing', 'Reverberation', 'Pink Petals'] });
    expect(segmentIngredients('Blood, Sweat, and Tears, and Reverberation', INDEX))
      .toEqual({ ok: true, members: ['Blood, Sweat, and Tears', 'Reverberation'] });
  });

  it('구분자는 ", and " / ", " / " and " 셋 다 받는다', () => {
    expect(segmentIngredients('Reverberation and Pink Petals', INDEX)).toEqual({ ok: true, members: ['Reverberation', 'Pink Petals'] });
    expect(segmentIngredients('Reverberation, and Pink Petals', INDEX)).toEqual({ ok: true, members: ['Reverberation', 'Pink Petals'] });
  });

  it('(MD)를 빼고 적어도 wikiKey로 낸다. 둥근 따옴표·대소문자도 맞춘다', () => {
    expect(segmentIngredients('Rusted Hilt, and Broken Blade', INDEX)).toEqual({ ok: true, members: ['Rusted Hilt (MD)', 'Broken Blade'] });
    expect(segmentIngredients("hot 'n juicy drumstick and Needle & Thread", INDEX))
      .toEqual({ ok: true, members: ['Hot ‘n Juicy Drumstick (MD)', 'Needle & Thread'] });
  });

  it('한 이름이 다른 이름의 앞부분이어도 구분자가 맞는 쪽만 고른다', () => {
    expect(segmentIngredients('Ash Tree, and Reverberation', INDEX)).toEqual({ ok: true, members: ['Ash Tree', 'Reverberation'] });
    expect(segmentIngredients('Ash, Tree', INDEX)).toEqual({ ok: true, members: ['Ash', 'Tree'] });
  });

  it('나누는 방법이 둘이면 ambiguous', () => {
    const idx = buildNameIndex([g('A'), g('B'), g('A, B'), g('C')]);
    const r = segmentIngredients('A, B, and C', idx);
    expect(r.ok).toBe(false);
    expect(r).toMatchObject({ reason: 'ambiguous' });
    if (!r.ok && r.reason === 'ambiguous') expect(r.options).toHaveLength(2);
  });

  it('사전에 없는 이름(위키 오타)이 있으면 unparsed', () => {
    expect(segmentIngredients('Reverberatoin, and Pink Petals', INDEX)).toEqual({ ok: false, reason: 'unparsed' });
    expect(segmentIngredients('', INDEX)).toEqual({ ok: false, reason: 'unparsed' });
  });
});

const LUA = `local p = {}

p.MainGifts = {
	{ gift = "Reverberation" },
	{ gift = "A Certain Philosophy", event = 'When "failing" a Fusion, <br> this.' },
	{ gift = "Blood, Sweat, and Tears", event = "'''Fuse E.G.O Gifts:''' <br> Once, A Blessing, and Pink Petals" },
}

p.ThemedGifts = {
	{ gift = "Hot ‘n Juicy Drumstick (MD)", event = "Hell's Chicken" },
	{ gift = "Ash Tree", event = "'''Fuse E.G.O Gifts:'''<br>Ash, Tree" },
	{ gift = "Mystery", event = "'''Fuse E.G.O Gifts:''' <br> Reverberatoin, and Ash" },
}

p.FusionGifts = { -- WIP
}

p.EnchancableGifts = {
	"Reverberation",
}

p.StoryGifts = { -- WIP
	{ header = "==Canto I==", gifts = {gift = "", event = ""} }
}

return p
`;

describe('parseEgoGiftList', () => {
  it('표 이름과 항목을 읽는다. 이름만 나열한 표와 빈 항목은 건너뛴다', () => {
    const e = parseEgoGiftList(LUA);
    expect(e.map((x) => [x.list, x.gift])).toEqual([
      ['MainGifts', 'Reverberation'],
      ['MainGifts', 'A Certain Philosophy'],
      ['MainGifts', 'Blood, Sweat, and Tears'],
      ['ThemedGifts', 'Hot ‘n Juicy Drumstick (MD)'],
      ['ThemedGifts', 'Ash Tree'],
      ['ThemedGifts', 'Mystery'],
    ]);
    expect(e[0]!.event).toBeUndefined();
    expect(e[1]!.event).toBe('When "failing" a Fusion, <br> this.');
    expect(e[3]!.event).toBe("Hell's Chicken");
  });

  it.each([
    ['event 값 형식이 다름', '\t{ gift = "A", event = [[x]] },'],
    ['필드 순서가 다름', '\t{ event = "[[Some Event]]", gift = "A" },'],
    ['{만 있는 줄', '\t{\n\t\tgift = "A", event = "x" },'],
    ['header 줄에 실제 기프트', '\t{ header = "==X==", gifts = {gift = "A", event = "x"} }'],
  ])('형식을 모르는 항목은 던진다: %s', (_, line) => {
    expect(() => parseEgoGiftList(`p.MainGifts = {\n${line}\n}`)).toThrow('형식을 모른다');
  });
});

describe('parseFusionRecipes', () => {
  it('융합 항목만 뽑고, 나누지 못한 것은 실패로 낸다', () => {
    const { recipes, failures } = parseFusionRecipes(parseEgoGiftList(LUA), INDEX);
    expect(recipes).toEqual([
      { result: 'Blood, Sweat, and Tears', resultKey: 'Blood, Sweat, and Tears', ingredients: ['Once, A Blessing', 'Pink Petals'], text: 'Once, A Blessing, and Pink Petals' },
      { result: 'Ash Tree', resultKey: 'Ash Tree', ingredients: ['Ash', 'Tree'], text: 'Ash, Tree' },
    ]);
    expect(failures).toEqual([{ result: 'Mystery', text: 'Reverberatoin, and Ash', reason: 'unparsed' }]);
  });
});

const PAGE = `{{ThemePackInfo
|color=#c72e1f
|name=Hell's Chicken
|img=Hell's Chicken Theme Pack.png
|source=[[Intervallo I: Hell's Chicken]] {{Small|note}}
|unique=Hot ‘n Juicy Drumstick (MD); Needle & Thread ;Rusted Hilt;
}}The '''Hell's Chicken Theme Pack''' ... {{GiftList|x}}`;

describe('테마팩 문서', () => {
  it('ThemePackInfo 틀을 괄호 짝을 맞춰 잘라 낸다', () => {
    const block = extractThemePackInfo(`앞 글 ${PAGE}`)!;
    expect(block.startsWith('{{ThemePackInfo')).toBe(true);
    expect(block.endsWith('|unique=Hot ‘n Juicy Drumstick (MD); Needle & Thread ;Rusted Hilt;\n}}')).toBe(true);
    expect(extractThemePackInfo('틀 없음 {{Other|a}}')).toBeUndefined();
  });

  it('name은 앞뒤 공백을 지우고, unique는 ;로 나눈다', () => {
    const p = parseThemePackInfo('Hell\'s Chicken Theme Pack', extractThemePackInfo(PAGE)!);
    expect(p).toEqual({
      title: "Hell's Chicken Theme Pack",
      name: "Hell's Chicken",
      unique: ['Hot ‘n Juicy Drumstick (MD)', 'Needle & Thread', 'Rusted Hilt'],
    });
  });

  it('unique가 없으면 빈 목록, name이 없으면 던진다', () => {
    expect(parseThemePackInfo('X', '{{ThemePackInfo\n|name=X\n}}').unique).toEqual([]);
    expect(() => parseThemePackInfo('X', '{{ThemePackInfo\n|img=a\n}}')).toThrow('name이 없다');
  });

  it('스냅샷: 틀이 없는 문서는 따로 내고, 이름을 wikiKey로 바꾼다', () => {
    const { pages, noInfobox } = parseThemePackSnapshot({
      listedBy: 'test',
      fetchedAt: '2026-12-09',
      pages: {
        'B Theme Pack': '{{ThemePackInfo\n|name=B\n|unique=Rusted Hilt; Unknown Gift; Ash\n}}',
        'A Theme Pack': '{{ThemePackInfo\n|name=A\n|unique=Ash\n}}',
        'C Theme Pack': null,
      },
    });
    expect(pages.map((p) => p.title)).toEqual(['A Theme Pack', 'B Theme Pack']);
    expect(noInfobox).toEqual(['C Theme Pack']);
    const { packs, unknown } = resolveThemePacks(pages, INDEX);
    expect(packs).toEqual([
      { title: 'A Theme Pack', name: 'A', members: ['Ash'] },
      { title: 'B Theme Pack', name: 'B', members: ['Rusted Hilt (MD)', 'Ash'] },
    ]);
    expect(unknown).toEqual([{ title: 'B Theme Pack', name: 'Unknown Gift' }]);
    expect(packsByMember(packs).get('Ash')).toEqual(['A Theme Pack', 'B Theme Pack']);
  });
});
