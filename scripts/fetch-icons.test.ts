import { describe, expect, it } from 'vitest';
import { parseWikiEgoGift, type WikiGift } from './parse-wiki.ts';
import {
  BATCH_SIZE,
  collectEnhancedImgnames,
  iconNameCandidates,
  iconTitle,
  lookupIcons,
  queryImageUrls,
  resolveImageInfo,
  wikiContentHash,
  type FetchLike,
  type ImageInfoResponse,
} from './fetch-icons.ts';

// 아래 응답은 api.php 형식을 흉내 낸 가짜다. 네트워크는 쓰지 않는다.
const page = (title: string, url: string) => ({ title, imageinfo: [{ url }] });

describe('resolveImageInfo', () => {
  it('normalized·redirects(연쇄)를 따라가 URL을 찾는다', () => {
    const res: ImageInfoResponse = {
      query: {
        normalized: [{ from: 'File:pocket Watch Gift.png', to: 'File:Pocket Watch Gift.png' }],
        redirects: [
          { from: 'File:Pocket Watch Gift.png', to: 'File:Pocket Watch - Type L Gift.png' },
          { from: 'File:Old Name Gift.png', to: 'File:Middle Name Gift.png' },
          { from: 'File:Middle Name Gift.png', to: 'File:New Name Gift.png' },
        ],
        pages: {
          '1': page('File:Pocket Watch - Type L Gift.png', 'https://w/images/Pocket_Watch_-_Type_L_Gift.png?74005f'),
          '2': page('File:New Name Gift.png', 'https://w/images/New_Name_Gift.png?abc'),
          '3': page('File:Plain Gift.png', 'https://w/images/Plain_Gift.png?1'),
        },
      },
    };
    const out = resolveImageInfo(['File:pocket Watch Gift.png', 'File:Old Name Gift.png', 'File:Plain Gift.png'], res);
    expect(out.get('File:pocket Watch Gift.png')).toBe('https://w/images/Pocket_Watch_-_Type_L_Gift.png?74005f');
    expect(out.get('File:Old Name Gift.png')).toBe('https://w/images/New_Name_Gift.png?abc');
    expect(out.get('File:Plain Gift.png')).toBe('https://w/images/Plain_Gift.png?1');
  });

  it('missing이어도 imageinfo가 있으면 URL을 쓴다 (설명 페이지는 없고 파일은 있는 경우)', () => {
    const out = resolveImageInfo(['File:Shared Gift.png'], {
      query: { pages: { '-1': { title: 'File:Shared Gift.png', missing: '', known: '', imageinfo: [{ url: 'https://w/Shared.png?9' }] } } },
    });
    expect(out.get('File:Shared Gift.png')).toBe('https://w/Shared.png?9');
  });

  it('missing·invalid·imageinfo 없음·응답에 없는 제목은 null', () => {
    const res: ImageInfoResponse = {
      query: {
        pages: {
          '-1': { title: 'File:Nothing Gift.png', missing: '' },
          '-2': { title: 'File:Bad Gift.png', invalid: '' },
          '5': { title: 'File:No Info Gift.png' },
        },
      },
    };
    const out = resolveImageInfo(['File:Nothing Gift.png', 'File:Bad Gift.png', 'File:No Info Gift.png', 'File:Absent Gift.png'], res);
    expect([...out.values()]).toEqual([null, null, null, null]);
  });

  it('URL은 인코딩과 ?해시를 그대로 둔다', () => {
    const url = 'https://limbuscompany.wiki.gg/images/Hot_%E2%80%98n_Juicy_Drumstick_Gift.png?d354cb';
    const out = resolveImageInfo(['File:Hot ‘n Juicy Drumstick Gift.png'], {
      query: { pages: { '9': page('File:Hot ‘n Juicy Drumstick Gift.png', url) } },
    });
    expect(out.get('File:Hot ‘n Juicy Drumstick Gift.png')).toBe(url);
  });

  it('formatversion=2의 pages 배열도 읽는다', () => {
    const out = resolveImageInfo(['File:A Gift.png'], { query: { pages: [page('File:A Gift.png', 'u')] } });
    expect(out.get('File:A Gift.png')).toBe('u');
  });

  it('순환 넘겨주기에서 멈춘다', () => {
    const out = resolveImageInfo(['File:A Gift.png'], {
      query: { redirects: [{ from: 'File:A Gift.png', to: 'File:B Gift.png' }, { from: 'File:B Gift.png', to: 'File:A Gift.png' }] },
    });
    expect(out.get('File:A Gift.png')).toBeNull();
  });
});

describe('wikiContentHash', () => {
  it('줄바꿈(CRLF·LF)만 다르면 같고, 내용이 다르면 다르다', () => {
    expect(wikiContentHash('return {\r\n\t["A"] = {},\r\n}\r\n')).toBe(wikiContentHash('return {\n\t["A"] = {},\n}\n'));
    expect(wikiContentHash('return {\n\t["A"] = {},\n}\n')).not.toBe(wikiContentHash('return {\n\t["B"] = {},\n}\n'));
    expect(wikiContentHash('')).toMatch(/^[0-9a-f]{64}$/);
  });
});

/** 요청받은 제목마다 `<제목>#url`을 돌려주는 가짜 api.php */
function fakeApi(opts: { missing?: Set<string>; extra?: Partial<ImageInfoResponse> } = {}) {
  const calls: string[][] = [];
  const fetchFn: FetchLike = async (url) => {
    const titles = new URL(url).searchParams.get('titles')!.split('|');
    calls.push(titles);
    const pages: Record<string, unknown> = {};
    titles.forEach((t, i) => {
      pages[String(opts.missing?.has(t) ? -(i + 1) : i + 1)] = opts.missing?.has(t) ? { title: t, missing: '' } : page(t, `${t}#url`);
    });
    return { ok: true, status: 200, text: async () => JSON.stringify({ query: { pages }, ...opts.extra }) };
  };
  return { calls, fetchFn };
}

describe('queryImageUrls', () => {
  it('50개씩 나눠 조회하고 같은 제목은 한 번만 보낸다', async () => {
    const titles = Array.from({ length: 120 }, (_, i) => iconTitle(`G${i}`));
    const { calls, fetchFn } = fakeApi();
    const out = await queryImageUrls([...titles, titles[0]!], { fetch: fetchFn, pauseMs: 0 });
    expect(calls.map((c) => c.length)).toEqual([BATCH_SIZE, BATCH_SIZE, 20]);
    expect(out.size).toBe(120);
    expect(out.get('File:G7 Gift.png')).toBe('File:G7 Gift.png#url');
  });

  it('HTTP 오류·error·continue가 오면 던진다', async () => {
    const bad: FetchLike = async () => ({ ok: false, status: 503, text: async () => '' });
    await expect(queryImageUrls(['File:A Gift.png'], { fetch: bad, pauseMs: 0 })).rejects.toThrow('HTTP 503');
    const html: FetchLike = async () => ({ ok: true, status: 200, text: async () => '<!DOCTYPE html><title>Just a moment...</title>' });
    await expect(queryImageUrls(['File:A Gift.png'], { fetch: html, pauseMs: 0 })).rejects.toThrow('JSON이 아니다');
    const err = fakeApi({ extra: { error: { code: 'badtitle', info: 'x' } } });
    await expect(queryImageUrls(['File:A Gift.png'], { fetch: err.fetchFn, pauseMs: 0 })).rejects.toThrow('badtitle');
    const cont = fakeApi({ extra: { continue: { iicontinue: 'x' } } });
    await expect(queryImageUrls(['File:A Gift.png'], { fetch: cont.fetchFn, pauseMs: 0 })).rejects.toThrow('continue');
  });
});

const LUA = [
  'return {',
  '\t--MD1 / Mirror of the Beginning',
  '\t["Hellterfly’s Dream"] = { name = "Hellterfly’s Dream", desc = "a, \\"b\\"", sin = "wrath", tier = "II", cost = 198, category = "Burn", upgrade = 2 },',
  '\t["Hellterfly’s Dream+"] = { name = "Hellterfly’s Dream", desc = "x", sin = "wrath", tier = "II", imgname = "Hellterfly\'s Dream" },',
  '\t["Hellterfly’s Dream++"] = { name = "Hellterfly’s Dream", desc = "x", sin = "wrath", tier = "II", imgname = "Hellterfly\'s Dream" },',
  '\t["Mask of the Parade (MD)+"] = { name = "Mask of the Parade", desc = "x", sin = "envy", tier = "III", imgname = "Mask of the Parade (MD)" },',
  '\t["Plain+"] = { name = "Plain", desc = "x", sin = "envy", tier = "I" },',
  '\t["Say \\"Hi\\"\\tTab"] = { name = "Say Hi", desc = "x", sin = "envy", tier = "I" },',
  '\t["Say \\"Hi\\"\\tTab+"] = { name = "Say Hi", desc = "x", sin = "envy", tier = "I", imgname = "Say Hi Alt" },',
  '}',
].join('\n');

const wikiGift = (wikiKey: string, nameEn: string, imgname?: string): WikiGift => ({
  wikiKey, nameEn, tier: 'II', keyword: 'none', sin: 'wrath', cost: null, section: 's', descEn: '', ...(imgname ? { imgname } : {}),
});

describe('강화판 imgname 대안', () => {
  it('강화판에만 있는 imgname을 기본 키로 모은다 (중복 제거)', () => {
    const m = collectEnhancedImgnames(LUA);
    expect(m.get("hellterfly's dream")).toEqual(["Hellterfly's Dream"]);
    expect(m.get('mask of the parade (md)')).toEqual(['Mask of the Parade (MD)']);
    expect(m.has('plain')).toBe(false);
  });

  it('이스케이프가 든 키도 파서가 낸 wikiKey와 같은 기본 키로 모은다 (parse-wiki.ts와 같은 규칙)', () => {
    const m = collectEnhancedImgnames(LUA);
    const parsed = parseWikiEgoGift(LUA).gifts;
    const sayHi = parsed.find((g) => g.nameEn === 'Say Hi')!;
    expect(sayHi.wikiKey).toBe('Say "Hi"\tTab');
    expect(iconNameCandidates(sayHi, m)).toEqual(['Say Hi', 'Say Hi Alt']);
    const hell = parsed.find((g) => g.nameEn === 'Hellterfly’s Dream')!;
    expect(iconNameCandidates(hell, m)).toEqual(['Hellterfly’s Dream', "Hellterfly's Dream"]);
  });

  it('후보 순서: imgname ?? 이름이 먼저, 강화판 imgname은 뒤. wikiKey의 (MD)는 쓰지 않는다', () => {
    const m = collectEnhancedImgnames(LUA);
    expect(iconNameCandidates(wikiGift('Mask of the Parade (MD)', 'Mask of the Parade'), m)).toEqual(['Mask of the Parade', 'Mask of the Parade (MD)']);
    expect(iconNameCandidates(wikiGift('Pocket Watch : Type L', 'Pocket Watch : Type L', 'Pocket Watch - Type L'), m)).toEqual(['Pocket Watch - Type L']);
  });

  it('기본 이름으로 못 찾을 때만 강화판 imgname을 조회하고, 그래도 없으면 null', async () => {
    const m = collectEnhancedImgnames(LUA);
    const gifts = [
      wikiGift('Hellterfly’s Dream', 'Hellterfly’s Dream'),
      wikiGift('Mask of the Parade (MD)', 'Mask of the Parade'),
      wikiGift('Lost', 'Lost'),
    ];
    const { calls, fetchFn } = fakeApi({ missing: new Set(['File:Hellterfly’s Dream Gift.png', 'File:Lost Gift.png']) });
    const r = await lookupIcons(gifts, m, { fetch: fetchFn, pauseMs: 0 });
    expect(calls).toEqual([
      ['File:Hellterfly’s Dream Gift.png', 'File:Mask of the Parade Gift.png', 'File:Lost Gift.png'],
      ["File:Hellterfly's Dream Gift.png"],
    ]);
    expect(r.icons['Hellterfly’s Dream']).toEqual({ title: "File:Hellterfly's Dream Gift.png", url: "File:Hellterfly's Dream Gift.png#url" });
    expect(r.icons['Mask of the Parade (MD)']).toEqual({ title: 'File:Mask of the Parade Gift.png', url: 'File:Mask of the Parade Gift.png#url' });
    expect(r.icons['Lost']).toEqual({ title: 'File:Lost Gift.png', url: null });
    expect(r.fallbackUsed).toEqual([{ wikiKey: 'Hellterfly’s Dream', tried: 'File:Hellterfly’s Dream Gift.png', used: "File:Hellterfly's Dream Gift.png" }]);
    expect(r.missing).toEqual(['Lost']);
    expect(Object.keys(r.icons)).toEqual(['Hellterfly’s Dream', 'Lost', 'Mask of the Parade (MD)']);
  });
});
