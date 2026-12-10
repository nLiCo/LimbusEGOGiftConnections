import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Gift } from '../src/types.ts';
import {
  descFactions,
  descSlots,
  descTags,
  effectBoardLines,
  factionFamily,
  factionsReport,
  giftEffects,
  latestWikiPath,
  mentionsFormation,
  parseWikiVariants,
  slotsReport,
  tagUses,
  tagsReport,
  upgradeChange,
  wikiSlots,
  wikiStatuses,
} from './puzzles-draft-effects.ts';

// 테스트 전용 가짜 기프트와 가짜 위키 줄. 실제 게임 데이터가 아니다.
const gift = (id: number, nameKo: string, descKo: string, wikiKey = `Fake ${id}`): Gift => ({
  id, wikiKey, nameKo, nameEn: wikiKey, tier: 'II', keyword: 'none', sin: 'envy', section: 'test', icon: null, descKo,
});
const G = [
  gift(1, '메스', '[편성 4번 인격 전용 효과] 턴 종료 시 다음 턴에 [Agility] 1 얻음.'),
  gift(2, '대못', '[편성 4번 인격 전용 효과] 턴 시작 시 [PenetrateDamageUp] 1 얻음.'),
  gift(3, '망치', '[편성 순서 2, 4번 인격 전용 효과] 적에게 [Agility] 2 부여.'),
  gift(4, '가위', '[편성 6번 인격 전용 효과] 피해량 +10%.', "Tailor's Scissors"),
  gift(5, '등불', '편성 순서가 제일 빠른 인격이 [Agility]을 이미 보유했다면 피해량 +5%.'),
  gift(6, '항아리', '전투 승리 시 코스트 20% 증가'),
];
const wikiLine = (key: string, desc: string): string => `\t["${key}"] = { name = "${key}", desc = "${desc}", sin = "envy", tier = "II", cost = 1 },`;
const WIKI = [
  wikiLine('Fake 1', '[Effects apply only to the #4 Deployed Identity]<br>gain {{StatusEffect|Haste|d}}'),
  wikiLine('Fake 1+', '[Effects apply only to the #4 Deployed Identity]<br>gain {{StatusEffect|Haste|d}}'),
  wikiLine('Fake 1++', '[Effects apply only to the #4, #5 Deployed Identities]<br>gain {{StatusEffect|Haste|d}} {{StatusEffect|Damage Up|d}}'),
  wikiLine('Fake 2', '[Effects apply only to #4 Deployed Identity]'),
  wikiLine('Fake 3', '[Effects apply only to #2, #4 Deployed Identities]'),
  wikiLine("Tailor's Scissors", '[Effects apply only to #6 Deployed Identity]'),
  wikiLine("Tailor's Scissors+", '[Effects apply only to #4, #6 Deployed Identities]'),
  wikiLine('Fake 5', '[#1 Deployed Identity Exclusive Effect] {{StatusEffect|Haste|d}}'),
  '\t["Broken \\"Entry"] = { name = 이상한 값 },',
].join('\n');
const wiki = parseWikiVariants(WIKI);

describe('클라이언트 설명문', () => {
  it('상태 효과 ID와 편성 번호를 뽑는다', () => {
    expect(descTags(G[0]!.descKo)).toEqual(['Agility']);
    expect(descTags('[AttackDmgUp] 1, [Agility] 1, [AttackDmgUp]')).toEqual(['AttackDmgUp', 'Agility']);
    expect(descSlots(G[0]!.descKo)).toEqual([4]);
    expect(descSlots(G[2]!.descKo)).toEqual([2, 4]);
    expect(descSlots('[편성 1번, 2번 인격 전용 효과]')).toEqual([1, 2]);
    expect(descSlots(G[4]!.descKo)).toEqual([]);
    expect(mentionsFormation(G[4]!.descKo)).toBe(true);
  });

  it('쓰임: 얻음·부여·그 밖 (뒤따르는 같은 문장의 첫 동사)', () => {
    expect(tagUses(G[0]!.descKo!, 'Agility')).toEqual(['얻음']);
    expect(tagUses(G[2]!.descKo!, 'Agility')).toEqual(['부여']);
    expect(tagUses(G[4]!.descKo!, 'Agility')).toEqual(['그 밖']);
    expect(tagUses('[AttackDmgUp] 1, [Agility] 1 효과 중 하나를 부여.', 'AttackDmgUp')).toEqual(['부여']);
    expect(tagUses('[Agility] 1 얻음. 적에게 [Agility] 1 부여', 'Agility')).toEqual(['얻음', '부여']);
  });
});

describe('위키 강화판', () => {
  it('편성 번호와 상태 효과(위키 표기)를 뽑고, 기본 키로 묶는다', () => {
    expect(wikiSlots('[Effects apply only to #1, #2, and #3 Deployed Identities]<br>[#9 other]')).toEqual([1, 2, 3]);
    expect(wikiSlots('[#1 Deployed Identity Exclusive Effect]')).toEqual([1]);
    expect(wikiStatuses('{{StatusEffect|Haste|d}} {{StatusEffect|Burn}} {{StatusEffect|Haste}}')).toEqual(['Burn', 'Haste']);
    expect(wiki.get('fake 1')!.map((v) => v.level)).toEqual([0, 1, 2]);
    expect(wiki.get("tailor's scissors")!.map((v) => v.slots)).toEqual([[6], [4, 6]]);
  });

  it('강화하면 바뀌는 편성 번호·상태 효과를 요약한다', () => {
    expect(upgradeChange(wiki.get('fake 1'))).toEqual({ slots: '기본 4번 → +1 4번 → +2 4·5번', statuses: '+2 추가 Damage Up' });
    expect(upgradeChange(wiki.get('fake 2'))).toEqual({});
    expect(upgradeChange(undefined)).toEqual({});
  });

  it('가장 최근 스냅샷 경로를 고른다', () => {
    const dir = mkdtempSync(join(tmpdir(), 'raw-'));
    try {
      expect(latestWikiPath(join(dir, 'none'))).toBeUndefined();
      expect(latestWikiPath(dir)).toBeUndefined();
      for (const f of ['wiki-egogift-2026-01-02.lua', 'wiki-egogift-2026-12-09.lua', 'wiki-egogiftlist-2026-12-31.lua']) writeFileSync(join(dir, f), '');
      expect(latestWikiPath(dir)).toBe(join(dir, 'wiki-egogift-2026-12-09.lua'));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('giftEffects는 위키 기본판 번호와 강화판 유무를 함께 낸다', () => {
    const e = giftEffects(G[0]!, wiki);
    expect(e).toMatchObject({ tags: ['Agility'], slots: [4], wikiBaseSlots: [4], hasUpgrades: true });
    expect(giftEffects(G[5]!, wiki)).toMatchObject({ wikiBaseSlots: undefined, hasUpgrades: false, upgrade: {} });
  });
});

describe('tags·slots 보고서', () => {
  it('tags: 목록과 쓰임별 목록', () => {
    expect(tagsReport(G, wiki).join('\n')).toContain('  [Agility] 3');
    const out = tagsReport(G, wiki, '[Agility]').join('\n');
    expect(out).toContain('[Agility] 3장');
    expect(out).toContain('  얻음: 1장\n    메스(II) = Fake 1 — 강화하면 바뀜(위키 표기): +2 추가 Damage Up');
    expect(out).toContain('  부여: 1장\n    망치(II) = Fake 3');
    expect(out).toContain('  그 밖: 1장\n    등불(II) = Fake 5');
    expect(tagsReport(G, wiki, 'agility')[0]).toContain('없다');
    expect(tagsReport(G, undefined, 'Agility').join('\n')).toContain('위키 스냅샷이 없어');
  });

  it('slots: 번호별 장수, 한 번호의 목록, 강화하면 붙는 기프트', () => {
    const all = slotsReport(G, wiki).join('\n');
    expect(all).toContain('  4번: 3장');
    expect(all).toContain("'편성'(편성 순서가 가장 빠른 등)을 따지는 설명: 1장");
    expect(all).toContain('강화하면 편성 번호가 바뀌는 기프트: 2장 — 메스, 가위');
    const four = slotsReport(G, wiki, '4번').join('\n');
    expect(four).toContain('편성 4번 전용 효과 3장');
    expect(four).toContain('메스(II) = Fake 1 [4번] — 강화하면 바뀜: 기본 4번 → +1 4번 → +2 4·5번');
    expect(four).toContain("강화하면 4번이 붙는 기프트 1장");
    expect(four).toContain("가위(II) = Tailor's Scissors — 기본 6번 → +1 4·6번");
    expect(slotsReport(G, wiki, 'x')[0]).toContain('1 이상의 정수');
  });

  it('slots: 클라이언트와 위키 기본판의 번호가 다르면 알린다', () => {
    const odd = [gift(1, '메스', '[편성 3번 인격 전용 효과]')];
    expect(slotsReport(odd, wiki, '4').join('\n')).toContain('메스(II): 클라이언트 3번, 위키 4번');
  });
});

describe('판 보고서 9절', () => {
  const groupOf = new Map([[1, 0], [2, 0], [3, 0], [4, 1], [5, 1], [6, 1]]);
  it('카드별 값, 2장 이상인 값, 묶음 공통 값과 함정 후보, 강화판', () => {
    const out = effectBoardLines(G, groupOf, ['편성 4번', '기타'], wiki).join('\n');
    expect(out).toContain('  0 | 메스 | 편성 4번 | [Agility]');
    expect(out).toContain('  1 | 등불 | 편성 문구 | [Agility]');
    expect(out).toContain('판 위 2장 이상인 값 (★ = 정확히 4장): 편성 4번 3 · [Agility] 3');
    expect(out).toContain('묶음 0(편성 4번) 넷 다 편성 4번: 판 위 다른 카드 없음');
    expect(out).toContain('강화판 확인: 2장');
    expect(out).toContain('메스[묶음 0] — 편성 기본 4번 → +1 4번 → +2 4·5번 — 상태 효과(위키 표기) +2 추가 Damage Up');
    expect(out).toContain('위키 항목을 못 찾은 카드: 항아리');
  });

  it('정확히 4장: 한 묶음이면 그 효과만으로 갈린다, 아니면 다른 정답 주의', () => {
    const four = [...G, gift(7, '바늘', '[Agility] 1 얻음')];
    const go = new Map([...groupOf, [7, 0]]);
    expect(effectBoardLines(four, go, ['a', 'b'], wiki).join('\n')).toContain('주의: [Agility] 4장 — 메스[묶음 0], 망치[묶음 0], 등불[묶음 1], 바늘[묶음 0]');
    const same = new Map([...go, [5, 0]]);
    expect(effectBoardLines(four, same, ['a', 'b'], wiki).join('\n')).toContain('[Agility] 4장 = 묶음 0(a). 라벨이 이 효과가 아니면');
  });

  it('묶음 없는 목록·위키 없음', () => {
    const out = effectBoardLines(G, new Map(), null, undefined).join('\n');
    expect(out).toContain('  - | 메스 | 편성 4번 | [Agility]');
    expect(out).toContain('위키 스냅샷이 없어');
    expect(out).not.toContain('강화판 확인:');
  });
});

describe('소속', () => {
  it('설명문에서 소속 이름을 뽑고 계열로 묶는다', () => {
    expect(descFactions('중지 소속 인격은 효과가 강화되어 코인 위력 +2')).toEqual(['중지']);
    expect(descFactions('코인 위력 +1 - 중지 소속 인격일 경우 효과를 대신하여')).toEqual(['중지']);
    expect(descFactions('턴 당 1회) 섕크 협회 소속 인격은 신속 1 얻음')).toEqual(['섕크 협회']);
    expect(descFactions('위력 +3 N사 광신도 소속 인격')).toEqual(['N사 광신도']);
    expect(descFactions('턴 종료 시 흑수 - 묘 소속이면')).toEqual(['흑수 - 묘']);
    expect(descFactions('흑수-유 소속 인격이')).toEqual(['흑수-유']);
    expect(descFactions('얻음. 검계 또는 흑운회 소속 인격')).toEqual(['흑운회', '검계']);
    expect(descFactions('같은 소속의 인격이 피격 시, 해당 소속')).toEqual([]);
    expect(factionFamily('흑수 - 묘')).toBe('흑수');
    expect(factionFamily('흑수-유')).toBe('흑수');
    expect(factionFamily('약지 신체파')).toBe('약지');
    expect(factionFamily('섕크 협회')).toBe('섕크 협회');
  });

  it('factions 보고서와 판 보고서 9절의 소속 값', () => {
    const fx = [
      gift(11, '규율', '타격 기본 스킬의 코인 위력 +1, 중지 소속 인격은 효과가 강화'),
      gift(12, '장부', '중지 소속 인격이 턴 시작 시 [HitResultUp] 1 얻음'),
      gift(13, '삿갓', '턴 종료 시 흑수 - 묘 소속이면 [Agility] 2 얻음'),
    ];
    expect(factionsReport(fx).join('\n')).toContain('  중지 2');
    expect(factionsReport(fx, '흑수 - 묘').join('\n')).toContain("'흑수' 소속이 나오는 기프트 1장");
    expect(factionsReport(fx, '없음')[0]).toContain('없다');
    const out = effectBoardLines(fx, new Map([[11, 0], [12, 0], [13, 1]]), ['a', 'b'], undefined).join('\n');
    expect(out).toContain('  0 | 규율 | - | - | 소속 중지');
    expect(out).toContain('소속 중지 2');
  });
});
