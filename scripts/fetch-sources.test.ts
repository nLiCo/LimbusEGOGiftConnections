import { describe, expect, it } from 'vitest';
import { buildThemePackSnapshot, fetchEgoGiftList, fetchPageContents, fetchThemeNamesEn, listThemePackTitles } from './fetch-sources.ts';

/** URL 조각 → 응답 본문. 순서대로 처음 맞는 것을 돌려준다. 요청 URL은 calls에 남는다. */
function fakeFetch(routes: [RegExp, string | (() => string)][]) {
  const calls: string[] = [];
  const f = async (url: string) => {
    calls.push(url);
    const hit = routes.find(([re]) => re.test(url));
    if (!hit) return { ok: false, status: 404, text: async () => 'not found' };
    const body = typeof hit[1] === 'function' ? hit[1]() : hit[1];
    return { ok: true, status: 200, text: async () => body };
  };
  return { f, calls };
}

describe('fetch-sources (가짜 응답, 네트워크 안 씀)', () => {
  it('Module:EgoGiftList/data가 아니면(HTML 등) 던진다', async () => {
    const ok = fakeFetch([[/EgoGiftList/, 'local p = {}\n\np.ThemedGifts = {\n}\n']]);
    await expect(fetchEgoGiftList(ok.f)).resolves.toContain('p.ThemedGifts');
    const html = fakeFetch([[/EgoGiftList/, '<!DOCTYPE html><title>Just a moment</title>']]);
    await expect(fetchEgoGiftList(html.f)).rejects.toThrow('형식이 아니다');
  });

  it('틀을 쓰는 문서 목록은 continue를 따라가고 제목순으로 낸다', async () => {
    let n = 0;
    const { f, calls } = fakeFetch([[/list=embeddedin/, () => (n++ === 0
      ? JSON.stringify({ continue: { eicontinue: '0|123', continue: '-||' }, query: { embeddedin: [{ ns: 0, title: 'B Theme Pack' }] } })
      : JSON.stringify({ query: { embeddedin: [{ ns: 0, title: 'A Theme Pack' }] } }))]]);
    expect(await listThemePackTitles(f)).toEqual(['A Theme Pack', 'B Theme Pack']);
    expect(calls[1]).toContain('eicontinue=0%7C123');
  });

  it('문서 원문 응답에 continue가 있으면(일부 빠짐) 저장하지 않고 던진다', async () => {
    const { f } = fakeFetch([[/prop=revisions/, JSON.stringify({ continue: { rvcontinue: 'x' }, query: { pages: [] } })]]);
    await expect(fetchPageContents(['A Theme Pack'], f, 0)).rejects.toThrow('continue');
  });

  it('스냅샷에는 틀 원문만 남긴다. 틀이 없으면 null', async () => {
    const content = 'x {{ThemePackInfo\n|name=A\n|unique=B; C\n}} 본문 {{GiftList|B; C}}';
    const { f } = fakeFetch([[/prop=revisions/, JSON.stringify({ query: { pages: [
      { title: 'A Theme Pack', revisions: [{ slots: { main: { content } } }] },
      { title: 'List of Floor Themes', revisions: [{ slots: { main: { content: '목록' } } }] },
    ] } })]]);
    const contents = await fetchPageContents(['A Theme Pack', 'List of Floor Themes'], f, 0);
    expect(buildThemePackSnapshot(contents, '2026-12-09')).toEqual({
      listedBy: 'embeddedin:Template:ThemePackInfo',
      fetchedAt: '2026-12-09',
      pages: { 'A Theme Pack': '{{ThemePackInfo\n|name=A\n|unique=B; C\n}}', 'List of Floor Themes': null },
    });
  });

  it('영어 테마팩 이름은 주어진 커밋의 EN/MirrorDungeonTheme-*.json에서 받는다', async () => {
    const C = 'a'.repeat(40);
    const { f, calls } = fakeFetch([
      [new RegExp(`git/trees/${C}$`), JSON.stringify({ tree: [{ path: 'EN', type: 'tree', sha: 'en1' }, { path: 'KR', type: 'tree', sha: 'kr1' }] })],
      [/git\/trees\/en1$/, JSON.stringify({ tree: [
        { path: 'MirrorDungeonTheme-1.json', type: 'blob', sha: 'x' },
        { path: 'MirrorDungeonTheme-2.json', type: 'blob', sha: 'y' },
        { path: 'EGOgift.json', type: 'blob', sha: 'z' },
      ] })],
      [/EN\/MirrorDungeonTheme-1\.json$/, '﻿{"dataList":[{"id":1101,"name":"Hell\'s Chicken"},{"id":1002,"name":"The Outcast"}]}'],
      [/EN\/MirrorDungeonTheme-2\.json$/, '{"dataList":[{"id":1101,"name":"Other"},{"id":1309,"name":"Emotional Indolence "}]}'],
    ]);
    const r = await fetchThemeNamesEn(C, f);
    expect(r.names).toEqual({ '1002': 'The Outcast', '1101': "Hell's Chicken", '1309': 'Emotional Indolence ' });
    expect(Object.keys(r.names)).toEqual(['1002', '1101', '1309']);
    expect(r.files).toEqual(['MirrorDungeonTheme-1.json', 'MirrorDungeonTheme-2.json']);
    expect(r.warnings).toEqual([expect.stringContaining('1101')]);
    expect(calls.every((u) => !u.includes('EGOgift'))).toBe(true);
    expect(calls.filter((u) => u.includes('raw.githubusercontent.com')).every((u) => u.includes(`/${C}/EN/`))).toBe(true);
  });
});
