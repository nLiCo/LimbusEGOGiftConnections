import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { normalizeKey } from '../src/keys.ts';
import type { Gift, GiftData } from '../src/types.ts';
import {
  buildFromRaw,
  buildGiftData,
  generatedAtFrom,
  looseKey,
  serializeGiftData,
  type BuildInput,
  type RawSources,
} from './build-data.ts';
import { wikiContentHash, type IconSnapshot } from './fetch-icons.ts';
import type { GiftName } from './names.ts';
import type { WikiGift } from './parse-wiki.ts';

// ---- 손으로 만든 가짜 데이터 ----

const wg = (wikiKey: string, nameEn = wikiKey.replace(/ \(MD\)$/, ''), extra: Partial<WikiGift> = {}): WikiGift => ({
  wikiKey, nameEn, tier: 'II', keyword: 'burn', sin: 'wrath', cost: 100, section: 'MD1', descEn: 'en', ...extra,
});
const nm = (id: number, nameEn: string, nameKo = `${nameEn} 한`, descKo = `${nameKo} 설명`): GiftName => ({ id, nameKo, nameEn, descKo });
const icon = (key: string) => ({ [key]: { title: `File:${key} Gift.png`, url: `https://w/${key}.png?1` } });

function input(over: Partial<BuildInput>): BuildInput {
  return { wiki: [], names: [], icons: {}, sources: ['wiki-egogift-2026-12-09.lua'], ...over };
}

describe('buildGiftData (가짜 데이터)', () => {
  it('영어 이름으로 결합하고 9xxx를 쓴다. 필드 순서는 DATA.md 5절, themePack·fusionOf는 없다', () => {
    const r = buildGiftData(input({
      wiki: [wg('Alpha’s Thing', 'Alpha’s Thing', { tier: 'IV', keyword: 'tremor', sin: 'lust', section: 'MD2' })],
      names: [nm(1052, "Alpha's Thing"), nm(9701, "Alpha's Thing", '알파')],
      icons: icon('Alpha’s Thing'),
    }));
    expect(r.failures).toEqual([]);
    expect(r.data.gifts).toEqual([{
      id: 9701, wikiKey: 'Alpha’s Thing', nameKo: '알파', nameEn: "Alpha's Thing", tier: 'IV', keyword: 'tremor', sin: 'lust',
      section: 'MD2', icon: 'https://w/Alpha’s Thing.png?1', descKo: '알파 설명',
    }]);
    expect(Object.keys(r.data.gifts[0]!)).toEqual(['id', 'wikiKey', 'nameKo', 'nameEn', 'tier', 'keyword', 'sin', 'section', 'icon', 'descKo']);
    expect(r.unusedClientIds).toEqual([1052]);
  });

  it('실패를 이유별로 나눈다: 여러 ID / 철자 차이 / (MD) / 클라이언트에 없음', () => {
    const r = buildGiftData(input({
      wiki: [
        wg('A Sign'),                       // 9xxx 없이 둘 → 모호
        wg('Needle & Thread'),              // "Needle and Thread"만 있음 → 철자 후보
        wg('Rusty  Hilt'),                  // 공백 차이 → 철자 후보
        wg('Lost Story (MD)'),              // (MD) 키인데 없음
        wg('Brand New Gift'),               // 없음
      ],
      names: [nm(1021, 'A sign'), nm(1022, 'A sign'), nm(9300, 'Needle and Thread'), nm(9301, 'Rusty Hilt')],
    }));
    expect(r.data.gifts).toEqual([]);
    expect(r.failures.map((f) => [f.reason, f.wikiKey, f.candidates])).toEqual([
      ['ambiguous', 'A Sign', [1021, 1022]],
      ['md', 'Lost Story (MD)', []],
      ['notInClient', 'Brand New Gift', []],
      ['spelling', 'Needle & Thread', [9300]],
      ['spelling', 'Rusty  Hilt', [9301]],
    ]);
  });

  it('모호할 때 9xxx가 있으면 후보도 9xxx만 낸다 (resolveGiftId가 고르지 않을 ID는 안 냄)', () => {
    const r = buildGiftData(input({
      wiki: [wg('A Sign')],
      names: [nm(1021, 'A sign'), nm(9021, 'A sign'), nm(9022, 'A sign')],
    }));
    expect(r.failures.map((f) => [f.reason, f.candidates])).toEqual([['ambiguous', [9021, 9022]]]);
  });

  it('위키 기프트 둘이 같은 ID에 붙으면 던진다', () => {
    expect(() => buildGiftData(input({ wiki: [wg('Twin (MD)', 'Twin'), wg('Twin Copy', 'Twin')], names: [nm(9001, 'Twin')] })))
      .toThrow('같은 ID 9001');
  });

  it('wikiKey가 정규화 후 겹치면 던진다', () => {
    expect(() => buildGiftData(input({ wiki: [wg('Hot ‘n Juicy'), wg("hot 'n juicy")] }))).toThrow('겹친다');
  });

  it('아이콘이 null이거나 스냅샷에 없으면 icon: null로 두고 목록에 낸다', () => {
    const r = buildGiftData(input({
      wiki: [wg('Has'), wg('Null'), wg('Absent')],
      names: [nm(9001, 'Has'), nm(9002, 'Null'), nm(9003, 'Absent')],
      icons: { ...icon('Has'), Null: { title: 'File:Null Gift.png', url: null } },
    }));
    expect(r.data.gifts.map((g) => g.icon)).toEqual(['https://w/Has.png?1', null, null]);
    expect(r.missingIcons).toEqual(['Absent', 'Null']);
    expect(r.notInIconSnapshot).toEqual(['Absent']);
  });

  it('id 오름차순·sources 정렬, generatedAt은 소스 이름의 가장 늦은 날짜. 다시 만들어도 같은 바이트', () => {
    const inp = input({
      wiki: [wg('B'), wg('A')],
      names: [nm(9002, 'A'), nm(9001, 'B')],
      sources: ['wiki-egogift-2026-12-01.lua', 'localize-abc.json', 'icons-2026-12-09.json'],
    });
    const a = buildGiftData(inp);
    expect(a.data.gifts.map((g) => g.id)).toEqual([9001, 9002]);
    expect(a.data.sources).toEqual(['icons-2026-12-09.json', 'localize-abc.json', 'wiki-egogift-2026-12-01.lua']);
    expect(a.data.generatedAt).toBe('2026-12-09');
    expect(serializeGiftData(buildGiftData(inp).data)).toBe(serializeGiftData(a.data));
  });

  it('generatedAtFrom: 날짜가 없으면 던진다', () => {
    expect(() => generatedAtFrom(['localize-abc.json'])).toThrow('날짜');
  });

  it('looseKey는 따옴표·기호·공백·&를 무시한다', () => {
    expect(looseKey('Hot ‘n Juicy  Drumstick')).toBe(looseKey("Hot 'n Juicy Drumstick"));
    expect(looseKey('Needle & Thread')).toBe(looseKey('Needle and Thread'));
    expect(looseKey('Blood, Sweat, and Tears')).toBe('bloodsweatandtears');
  });
});

// ---- 아이콘 스냅샷이 어느 위키 내용으로 만들어졌는지 (임시 폴더의 가짜 파일) ----

describe('buildFromRaw: 아이콘 스냅샷과 위키 스냅샷 대조', () => {
  const WIKI = 'return {\n\t--MD1\n\t["Alpha"] = { name = "Alpha", desc = "x", sin = "wrath", tier = "I" },\n}\n';
  const SRC: RawSources = {
    wiki: 'wiki-egogift-2026-12-09.lua',
    localize: `localize-${'0'.repeat(40)}.json`,
    icons: 'icons-2026-12-09.json',
  };
  let dir = '';

  function writeRaw(wikiText: string, snap: Partial<IconSnapshot>): void {
    writeFileSync(join(dir, SRC.wiki), wikiText);
    writeFileSync(join(dir, SRC.localize), JSON.stringify({ gifts: [nm(9001, 'Alpha')], themePacks: {} }));
    writeFileSync(join(dir, SRC.icons), JSON.stringify({ wikiSnapshot: SRC.wiki, fetchedAt: '2026-12-09', icons: icon('Alpha'), ...snap }));
  }

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'build-data-test-'));
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('해시가 같으면 경고가 없다 (위키 파일이 CRLF여도 같다)', () => {
    writeRaw(WIKI.replace(/\n/g, '\r\n'), { wikiSha256: wikiContentHash(WIKI) });
    const r = buildFromRaw(dir, SRC);
    expect(r.warnings).toEqual([]);
    expect(r.data.gifts.map((g) => g.icon)).toEqual(['https://w/Alpha.png?1']);
  });

  it('파일 이름은 같아도 내용이 바뀌었으면(같은 날 덮어씀) 경고한다', () => {
    writeRaw(WIKI.replace('tier = "I"', 'tier = "II"'), { wikiSha256: wikiContentHash(WIKI) });
    expect(buildFromRaw(dir, SRC).warnings).toEqual([expect.stringContaining('다른 위키 내용으로 만들었다')]);
  });

  it('wikiSha256이 없는 옛 형식이면 경고한다', () => {
    writeRaw(WIKI, {});
    expect(buildFromRaw(dir, SRC).warnings).toEqual([expect.stringContaining('wikiSha256이 없어')]);
  });
});

// ---- 커밋된 data/raw/ 스냅샷 (네트워크 안 씀) ----
// 개수를 고정한 테스트는 파일 이름을 직접 지정한다. 새 날짜 스냅샷을 받아도 이 테스트는 그대로다.
// 단 로컬라이즈 추출본은 하나만 두므로(D-016) 새로 받으면 아래 이름과 개수를 고친다.

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw');
const PINNED: RawSources = {
  wiki: 'wiki-egogift-2026-12-09.lua',
  localize: 'localize-231a8bcfc347273e7769b70ebc4f9f3e2fecaa5a.json',
  icons: 'icons-2026-12-09.json',
};

describe('실제 스냅샷 결합 (wiki 2026-12-09 + localize 231a8bc + icons 2026-12-09)', () => {
  let real: ReturnType<typeof buildFromRaw>;
  let byKey: Map<string, Gift>;
  const get = (key: string) => {
    const g = byKey.get(normalizeKey(key));
    if (!g) throw new Error(`gifts에 없음: ${key}`);
    return g;
  };

  beforeAll(() => {
    real = buildFromRaw(RAW, PINNED);
    byKey = new Map(real.data.gifts.map((g) => [normalizeKey(g.wikiKey), g]));
  });

  it('475개 중 456개 결합, 실패 19개는 전부 클라이언트 추출본에 없음', () => {
    expect(real.data.gifts).toHaveLength(456);
    expect(real.failures).toHaveLength(19);
    expect(new Set(real.failures.map((f) => f.reason))).toEqual(new Set(['notInClient']));
    expect(new Set(real.failures.map((f) => f.section))).toEqual(new Set([
      'MD8 / Mirror of Sisyphe', 'Walpurgisnacht No. 10 - The Wedge in the Wake of Dawnbreak',
    ]));
    expect(real.warnings).toEqual([]);
  });

  it.each([
    ['Blood, Sweat, and Tears', 9015, '고혈', 'II', 'tremor'],
    ['White Gossypium', 9020, '흰 목화', undefined, undefined],
    ['Fragment of Hellfire', 9105, '업화 조각', 'IV', 'burn'],
    ['Hot ‘n Juicy Drumstick (MD)', 9701, '뜨거운 육즙 다리살', 'III', 'burn'],
  ])('%s → %i → %s', (key, id, nameKo, tier, keyword) => {
    const g = get(key);
    expect(g).toMatchObject({ id, nameKo });
    if (tier) expect(g).toMatchObject({ tier, keyword });
  });

  it('표본 죄악 속성: 업화 조각 = lust, 뜨거운 육즙 다리살 = wrath', () => {
    expect(get('Fragment of Hellfire').sin).toBe('lust');
    expect(get("Hot 'n Juicy Drumstick (MD)").sin).toBe('wrath');
  });

  it('ID가 겹치지 않고 전부 9xxx, 아이콘은 위키 이미지 URL(?해시 포함)', () => {
    const ids = real.data.gifts.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id >= 9000 && id < 10000)).toBe(true);
    expect(real.missingIcons).toEqual([]);
    for (const g of real.data.gifts) expect(g.icon).toMatch(/^https:\/\/limbuscompany\.wiki\.gg\/images\/.+_Gift\.png\?[0-9a-f]+$/);
    expect(get('Fragment of Hellfire').icon).toBe('https://limbuscompany.wiki.gg/images/Fragment_of_Hellfire_Gift.png?1d5870');
  });
});

describe('src/data/gifts.json', () => {
  it('data/raw/ 최신 스냅샷으로 다시 만든 것과 같다 (손으로 고치지 않음, 새로 받았으면 다시 만듦)', () => {
    // Windows 체크아웃(core.autocrlf)은 CRLF일 수 있다. 저장소에는 LF로 들어간다 (.gitattributes text=auto).
    const committed = readFileSync(join(ROOT, 'src', 'data', 'gifts.json'), 'utf8').replace(/\r\n/g, '\n');
    const rebuilt = serializeGiftData(buildFromRaw(RAW).data);
    // 330KB 문자열 diff를 내지 않도록 같은지만 본다.
    expect(committed === rebuilt, 'src/data/gifts.json이 data/raw/ 최신 스냅샷과 다르다. npm run data:build를 돌린다.').toBe(true);
  });
});

// docs/PUZZLES.md 세 세트의 영어 이름. 표의 이름은 wikiKey와 다를 수 있어 (MD)를 붙여서도 찾는다.
const PUZZLE_NAMES = [
  'Fragment of Hellfire', 'Fragment of Decay', 'Fragment of Inertia', 'Fragment of Conceit',
  'Bone Stake', 'Skeletal Crumbs', 'Tangled Bones', 'Gathering Skulls',
  'Nightvision Goggles', 'Portable Battery Socket', 'Miniature Telepole', 'Lightning Rod',
  'Standard-duty Battery', 'Thunderbranch', 'Barbed Lasso', 'Smoking Gunpowder',
  'Rebate Token', 'New Release Pamphlet', 'Special Catalogue', 'Pre-order Discount',
  'Broken Revolver', 'Broken Glasses', 'Broken Compass', 'Broken Violin',
  'Punctured Memory', 'Sundered Memory', 'Crushed Memory', 'Lunar Memory',
  'Recollection of a Certain Day', 'Reminiscence', 'Pendant of Nostalgia', 'Four-leaf Clover',
  'Voodoo Doll', 'Old Wooden Doll', 'Little and To-be-Naughty Plushie', 'Jolly Plushie',
  'Rusted Muzzle', 'Arrested Hymn', 'Awe', 'Bloody Mist',
  "Hot 'n Juicy Drumstick", 'Dry-to-the-Bone Breast', 'Tango Marinade', 'Contaminated Needle & Thread',
  'Phlebotomy Pack', 'Bloody Gadget', 'Blood-red Mane', 'Blood, Sweat, and Tears',
];

describe('퍼즐용 48개 (docs/PUZZLES.md)', () => {
  let keys: Map<string, Gift>;
  beforeAll(() => {
    const committed = JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'gifts.json'), 'utf8')) as GiftData;
    keys = new Map(committed.gifts.map((g) => [normalizeKey(g.wikiKey), g]));
  });

  it('48개가 서로 다르다', () => {
    expect(new Set(PUZZLE_NAMES.map(normalizeKey)).size).toBe(48);
  });

  it.each(PUZZLE_NAMES)('%s: gifts.json에 있고 아이콘 URL이 있다', (name) => {
    const g = keys.get(normalizeKey(`${name} (MD)`)) ?? keys.get(normalizeKey(name));
    expect(g, name).toBeDefined();
    expect(g!.icon).toMatch(/^https:\/\//);
  });
});
