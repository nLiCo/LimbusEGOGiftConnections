// 설명문의 상태 효과 ID·편성 번호 색인과 위키 강화판(+) 비교 (T13, D-035). 읽기 전용.
// - 클라이언트 설명(descKo)은 상태 효과를 `[Agility]` 같은 영어 ID로, 편성 전용 효과를 `[편성 4번 인격 전용 효과]`로 적는다.
// - gifts.json에는 기본판 설명만 있다. 강화판은 위키 스냅샷(data/raw/wiki-egogift-<날짜>.lua)의 `"이름+"`·`"이름++"` 항목으로 본다.
// 쓰임 구분(얻음·부여·그 밖)은 문장 패턴으로 가른 1차 분류다. 라벨이 참인지는 설명문을 읽어 확인한다 (D-027).
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeKey } from '../src/keys.ts';
import type { Gift } from '../src/types.ts';
import { parseFields } from './parse-wiki.ts';

// ── 클라이언트 설명문 ──

/** 설명문에 나오는 상태 효과 ID (대괄호 안 영어 ID, 처음 나온 순서) */
export function descTags(desc = ''): string[] {
  return [...new Set([...desc.matchAll(/\[([A-Za-z][A-Za-z0-9_]*)\]/g)].map((m) => m[1]!))];
}

export type TagUse = '얻음' | '부여' | '그 밖';

/**
 * 그 ID가 나오는 자리마다, 뒤따르는 같은 문장(최대 60자)에서 먼저 나오는 동사로 가른다.
 * '얻'·'획득' → 얻음, '부여' → 부여, 둘 다 없으면 그 밖(조건·소모 등). 1차 분류라 사람이 확인한다.
 */
export function tagUses(desc: string, tag: string): TagUse[] {
  const uses = new Set<TagUse>();
  const needle = `[${tag}]`;
  for (let i = desc.indexOf(needle); i >= 0; i = desc.indexOf(needle, i + needle.length)) {
    const rest = desc.slice(i + needle.length);
    const end = rest.search(/[.。\n]/);
    const win = rest.slice(0, Math.min(end < 0 ? rest.length : end, 60));
    const gain = win.search(/얻|획득/);
    const give = win.indexOf('부여');
    if (gain >= 0 && (give < 0 || gain < give)) uses.add('얻음');
    else if (give >= 0) uses.add('부여');
    else uses.add('그 밖');
  }
  return [...uses];
}

const SLOT_TAG = /\[편성[^\]]*?전용 효과\]/g;

/** `[편성 1번, 2번 인격 전용 효과]`·`[편성 순서 2, 4번 인격 전용 효과]`의 번호 */
export function descSlots(desc = ''): number[] {
  const nums = [...desc.matchAll(SLOT_TAG)].flatMap((m) => [...m[0].matchAll(/\d+/g)].map((n) => Number(n[0])));
  return [...new Set(nums)].sort((a, b) => a - b);
}

/** 편성 전용 표기는 없지만 '편성'(예: 편성 순서가 가장 빠른)을 따지는 설명 */
export const mentionsFormation = (desc = ''): boolean => /편성/.test(desc);

// ── 소속 ──

const FACTION_SECOND = new Set(['협회', '광신도', '후보', '신체파', '야수파', '컴퍼니']);
const FACTION_STOP = new Set(['같은', '해당', '동일한', '모든', '다른', '무작위', '전장에', '있는']);

/**
 * 설명문에서 "<소속> 소속"의 소속 이름 (중지, 섕크 협회, N사 광신도, 흑수 - 묘, 약지 신체파 …).
 * "검계 또는 흑운회 소속"은 둘 다 낸다. 같은·해당·동일한 같은 말은 소속이 아니라 뺀다.
 */
export function descFactions(desc = ''): string[] {
  const text = desc.replace(/<\/?noparse>/g, '').replace(/\s+/g, ' ');
  const out = new Set<string>();
  for (const m of text.matchAll(/([^.()[\]]{0,30}?)\s*소속/g)) {
    const words = m[1]!.trim().split(' ').filter((w) => w.length > 0);
    const take = (end: number): string | undefined => {
      if (end < 0) return undefined;
      let w = words[end]!.replace(/^[-–[(]+/, '');
      // "흑수 - 묘"처럼 앞말도 이름일 때만 하위 소속이다. "코인 위력 +1 - 중지"의 '-'는 목록 기호다
      if (end >= 2 && words[end - 1] === '-' && /^[가-힣A-Za-z]+$/.test(words[end - 2]!) && words[end - 2] !== '부여') return `${words[end - 2]} - ${w}`;
      if (FACTION_SECOND.has(w) && end >= 1) w = `${words[end - 1]} ${w}`;
      return w;
    };
    const last = words.length - 1;
    const name = take(last);
    if (!name || FACTION_STOP.has(name) || /^\d+$/.test(name)) continue;
    out.add(name);
    const wordsUsed = name.split(' ').length;
    if (words[last - wordsUsed] === '또는') {
      const other = take(last - wordsUsed - 1);
      if (other && !FACTION_STOP.has(other)) out.add(other);
    }
  }
  return [...out];
}

/** 소속 계열: "흑수 - 묘" → "흑수", "약지 신체파" → "약지" */
export const factionFamily = (name: string): string => (/-/.test(name) ? name.split(/\s*-\s*/)[0]! : /\s(신체파|야수파)$/.test(name) ? name.split(' ')[0]! : name);

// ── 위키 강화판 ──

export interface WikiVariant {
  level: number; // 0 = 기본판, 1 = "+", 2 = "++"
  slots: number[];
  statuses: string[]; // 위키 {{StatusEffect|이름}}의 이름 (영어, 위키 표기)
}

/** 위키 설명의 `[Effects apply only to #4, #6 Deployed Identities]`·`[#1 Deployed Identity Exclusive Effect]` 번호 */
export function wikiSlots(desc: string): number[] {
  const nums = [...desc.matchAll(/\[[^\][]*Deployed Identit[^\]]*\]/g)].flatMap((m) => [...m[0].matchAll(/#(\d+)/g)].map((n) => Number(n[1])));
  return [...new Set(nums)].sort((a, b) => a - b);
}

export function wikiStatuses(desc: string): string[] {
  return [...new Set([...desc.matchAll(/\{\{StatusEffect\|([^|}]+)/g)].map((m) => m[1]!.trim()))].sort();
}

const ENTRY = /^\s*\["((?:[^"\\]|\\.)*)"\]\s*=\s*\{(.*)\},?\s*$/;

/** 위키 모듈 원문 → 기본 키(정규화) → 기본판·강화판 목록 (level 순) */
export function parseWikiVariants(raw: string): Map<string, WikiVariant[]> {
  const out = new Map<string, WikiVariant[]>();
  for (const line of raw.split(/\r?\n/)) {
    const m = ENTRY.exec(line);
    if (!m) continue;
    let fields: Record<string, string>;
    try {
      fields = parseFields(m[2]!);
    } catch {
      continue;
    }
    const key = m[1]!.replace(/\\(.)/g, '$1');
    const level = /\+*$/.exec(key)![0].length;
    const base = normalizeKey(key.slice(0, key.length - level));
    const desc = fields.desc ?? '';
    const list = out.get(base) ?? [];
    list.push({ level, slots: wikiSlots(desc), statuses: wikiStatuses(desc) });
    out.set(base, list);
  }
  for (const list of out.values()) list.sort((a, b) => a.level - b.level);
  return out;
}

/** data/raw/에서 가장 최근 위키 스냅샷 경로. 없으면 undefined */
export function latestWikiPath(rawDir: string): string | undefined {
  if (!existsSync(rawDir)) return undefined;
  const files = readdirSync(rawDir).filter((f) => /^wiki-egogift-\d{4}-\d{2}-\d{2}\.lua$/.test(f)).sort();
  return files.length > 0 ? join(rawDir, files.at(-1)!) : undefined;
}

export interface UpgradeChange {
  /** 강화하면 편성 번호가 바뀌면 "기본 6번 → +1 4·6번 → +2 4·6번" */
  slots?: string;
  /** 강화하면 위키 상태 효과가 바뀌면 "+1 추가 Haste" 같은 요약 */
  statuses?: string;
}

const fmtSlots = (s: number[]): string => (s.length > 0 ? `${s.join('·')}번` : '없음');
const lvName = (l: number): string => (l === 0 ? '기본' : `+${l}`);

export function upgradeChange(vs: WikiVariant[] | undefined): UpgradeChange {
  const base = vs?.find((v) => v.level === 0);
  if (!vs || !base) return {};
  const ups = vs.filter((v) => v.level > 0);
  const out: UpgradeChange = {};
  if (ups.some((v) => v.slots.join() !== base.slots.join())) out.slots = vs.map((v) => `${lvName(v.level)} ${fmtSlots(v.slots)}`).join(' → ');
  const parts: string[] = [];
  for (const v of ups) {
    const add = v.statuses.filter((s) => !base.statuses.includes(s));
    const drop = base.statuses.filter((s) => !v.statuses.includes(s));
    if (add.length > 0) parts.push(`${lvName(v.level)} 추가 ${add.join(', ')}`);
    if (drop.length > 0) parts.push(`${lvName(v.level)} 빠짐 ${drop.join(', ')}`);
  }
  if (parts.length > 0) out.statuses = parts.join('; ');
  return out;
}

// ── 색인 ──

export interface GiftEffects {
  tags: string[];
  /** 설명문에 나오는 소속 계열 */
  factions: string[];
  slots: number[];
  formation: boolean;
  upgrade: UpgradeChange;
  /** 위키 기본판의 편성 번호 (위키에 항목이 없으면 undefined) */
  wikiBaseSlots?: number[];
  /** 위키에 이 기프트의 강화판 항목이 있는지 */
  hasUpgrades: boolean;
}

export type WikiIndex = Map<string, WikiVariant[]>;

export function giftEffects(g: Gift, wiki?: WikiIndex): GiftEffects {
  const vs = wiki?.get(normalizeKey(g.wikiKey));
  return {
    tags: descTags(g.descKo),
    factions: [...new Set(descFactions(g.descKo).map(factionFamily))],
    slots: descSlots(g.descKo),
    formation: mentionsFormation(g.descKo),
    upgrade: upgradeChange(vs),
    wikiBaseSlots: vs?.find((v) => v.level === 0)?.slots,
    hasUpgrades: (vs ?? []).some((v) => v.level > 0),
  };
}

const short = (g: Gift): string => `${g.nameKo}(${g.tier})`;
const wikiNote = (wiki?: WikiIndex): string[] => (wiki ? [] : ['  위키 스냅샷이 없어 강화판은 확인하지 못했다 (data/raw/wiki-egogift-<날짜>.lua)']);

/** `tags` — ID 목록, 또는 한 ID의 기프트를 쓰임별로 */
export function tagsReport(gifts: Gift[], wiki: WikiIndex | undefined, id?: string): string[] {
  const want = id?.trim().replace(/^\[|\]$/g, '');
  if (!want) {
    const count = new Map<string, number>();
    for (const g of gifts) for (const t of descTags(g.descKo)) count.set(t, (count.get(t) ?? 0) + 1);
    const rows = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return [`설명문의 상태 효과 ID ${rows.length}종 (기본판 설명 기준, 장수 순). 한국어 이름은 데이터에 없다`, ...rows.map(([t, n]) => `  [${t}] ${n}`)];
  }
  const hits = gifts.filter((g) => descTags(g.descKo).includes(want));
  if (hits.length === 0) return [`[${want}]가 나오는 설명문이 없다. 인자 없이 tags를 돌려 ID를 확인한다 (대소문자 구분).`];
  const out = [`[${want}] ${hits.length}장 (쓰임은 문장 패턴으로 가른 1차 분류. 라벨에 쓰기 전에 설명문을 읽는다)`];
  for (const use of ['얻음', '부여', '그 밖'] as const) {
    const list = hits.filter((g) => tagUses(g.descKo ?? '', want).includes(use));
    out.push(`  ${use}: ${list.length}장`);
    for (const g of list) {
      const up = giftEffects(g, wiki).upgrade.statuses;
      out.push(`    ${short(g)} = ${g.wikiKey}${up ? ` — 강화하면 바뀜(위키 표기): ${up}` : ''}`);
    }
  }
  return [...out, ...wikiNote(wiki)];
}

/** `slots` — 편성 번호별 장수, 또는 한 번호의 기프트와 강화판 변화 */
export function slotsReport(gifts: Gift[], wiki: WikiIndex | undefined, slot?: string): string[] {
  const fx = new Map(gifts.map((g) => [g, giftEffects(g, wiki)]));
  const changed = gifts.filter((g) => fx.get(g)!.upgrade.slots);
  const n = slot?.trim() ? Number(slot.trim().replace(/번$/, '')) : undefined;
  if (n === undefined) {
    const by = new Map<number, number>();
    for (const g of gifts) for (const s of fx.get(g)!.slots) by.set(s, (by.get(s) ?? 0) + 1);
    const onlyText = gifts.filter((g) => fx.get(g)!.slots.length === 0 && fx.get(g)!.formation);
    return [
      '편성 N번 인격 전용 효과 (기본판 설명 기준)',
      ...[...by].sort((a, b) => a[0] - b[0]).map(([s, c]) => `  ${s}번: ${c}장`),
      `  전용 표기는 없고 '편성'(편성 순서가 가장 빠른 등)을 따지는 설명: ${onlyText.length}장`,
      `  강화하면 편성 번호가 바뀌는 기프트: ${changed.length}장${changed.length > 0 ? ` — ${changed.map((g) => g.nameKo).join(', ')}` : ''}`,
      ...wikiNote(wiki),
    ];
  }
  if (!Number.isInteger(n) || n < 1) return [`편성 번호는 1 이상의 정수로 준다: slots 4`];
  const base = gifts.filter((g) => fx.get(g)!.slots.includes(n));
  const out = [`편성 ${n}번 전용 효과 ${base.length}장 (기본판)`];
  for (const g of base) {
    const e = fx.get(g)!;
    out.push(`  ${short(g)} = ${g.wikiKey} [${fmtSlots(e.slots)}]${e.upgrade.slots ? ` — 강화하면 바뀜: ${e.upgrade.slots}` : ''}`);
  }
  if (wiki) {
    const gained = gifts.filter((g) => !fx.get(g)!.slots.includes(n) && (wiki.get(normalizeKey(g.wikiKey)) ?? []).some((v) => v.level > 0 && v.slots.includes(n)));
    out.push(`강화하면 ${n}번이 붙는 기프트 ${gained.length}장 (기본판으로 묶으면 라벨이 강화판에서 흔들린다)`);
    for (const g of gained) out.push(`  ${short(g)} = ${g.wikiKey} — ${fx.get(g)!.upgrade.slots}`);
    const mismatch = gifts.filter((g) => {
      const w = fx.get(g)!.wikiBaseSlots;
      const c = fx.get(g)!.slots;
      return w !== undefined && (w.includes(n) || c.includes(n)) && w.join() !== c.join();
    });
    if (mismatch.length > 0) {
      out.push(`클라이언트 설명과 위키 기본판의 편성 번호가 다른 기프트 ${mismatch.length}장 (클라이언트를 기준으로 하고 쓰기 전에 확인한다)`);
      for (const g of mismatch) out.push(`  ${short(g)}: 클라이언트 ${fmtSlots(fx.get(g)!.slots)}, 위키 ${fmtSlots(fx.get(g)!.wikiBaseSlots!)}`);
    }
  }
  return [...out, ...wikiNote(wiki)];
}

/** `factions` — 소속 계열 목록, 또는 한 소속의 기프트 */
export function factionsReport(gifts: Gift[], name?: string): string[] {
  const want = name?.trim();
  const byFam = new Map<string, Gift[]>();
  for (const g of gifts) for (const f of new Set(descFactions(g.descKo).map(factionFamily))) byFam.set(f, [...(byFam.get(f) ?? []), g]);
  if (!want) {
    const rows = [...byFam].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'ko'));
    return ['설명문에 "<소속> 소속"으로 나오는 소속 계열 (장수 순). 묶음은 4장 이상이어야 한다', ...rows.map(([f, l]) => `  ${f} ${l.length}`)];
  }
  const list = byFam.get(want) ?? byFam.get(factionFamily(want)) ?? [];
  if (list.length === 0) return [`'${want}' 소속이 나오는 설명문이 없다. 인자 없이 factions를 돌려 이름을 확인한다.`];
  const out = [`'${factionFamily(want)}' 소속이 나오는 기프트 ${list.length}장 (괄호는 설명문의 소속 이름, 테마팩·융합 표시)`];
  for (const g of list) {
    const names = descFactions(g.descKo).filter((n) => factionFamily(n) === factionFamily(want));
    out.push(`  ${short(g)} = ${g.wikiKey} (${names.join('·')})${g.themePacks?.length ? ` | ${g.themePacks.join(', ')}` : ''}${g.fusionOf ? ' | 융합' : ''}`);
  }
  return out;
}

/** 판 보고서 9절. groupOf: Gift.id → 묶음 인덱스, labels: 묶음 라벨 (묶음이 없으면 null) */
export function effectBoardLines(cards: Gift[], groupOf: Map<number, number>, labels: string[] | null, wiki: WikiIndex | undefined): string[] {
  const out = ['== 9. 상태 효과·편성 번호·소속 (기본판 설명 표기, 강화판은 위키 + 항목) =='];
  const fx = new Map(cards.map((g) => [g.id, giftEffects(g, wiki)]));
  const where = (g: Gift): string => {
    const gi = groupOf.get(g.id);
    return gi === undefined ? g.nameKo : `${g.nameKo}[묶음 ${gi}]`;
  };
  for (const g of cards) {
    const e = fx.get(g.id)!;
    const slot = e.slots.length > 0 ? `편성 ${fmtSlots(e.slots)}` : e.formation ? '편성 문구' : '-';
    const fac = e.factions.length > 0 ? ` | 소속 ${e.factions.join('·')}` : '';
    out.push(`  ${groupOf.get(g.id) ?? '-'} | ${g.nameKo} | ${slot} | ${e.tags.map((t) => `[${t}]`).join(' ') || '-'}${fac}`);
  }
  // 값 → 카드 (편성 번호와 상태 효과 ID를 같은 표에서 센다)
  const by = new Map<string, Gift[]>();
  for (const g of cards) {
    const e = fx.get(g.id)!;
    for (const s of e.slots) by.set(`편성 ${s}번`, [...(by.get(`편성 ${s}번`) ?? []), g]);
    for (const t of e.tags) by.set(`[${t}]`, [...(by.get(`[${t}]`) ?? []), g]);
    for (const f of e.factions) by.set(`소속 ${f}`, [...(by.get(`소속 ${f}`) ?? []), g]);
  }
  const multi = [...by].filter(([, s]) => s.length >= 2).sort((a, b) => b[1].length - a[1].length);
  out.push(`  판 위 2장 이상인 값 (★ = 정확히 4장): ${multi.length === 0 ? '없음' : multi.map(([v, s]) => `${v} ${s.length}${s.length === 4 ? '★' : ''}`).join(' · ')}`);
  for (const [v, set] of multi.filter(([, s]) => s.length === 4)) {
    const gi = labels ? [...new Set(set.map((g) => groupOf.get(g.id)))] : [];
    if (labels && gi.length === 1 && gi[0] !== undefined) {
      out.push(`    ${v} 4장 = 묶음 ${gi[0]}(${labels[gi[0]]}). 라벨이 이 효과가 아니면 이 효과만으로 묶음이 갈린다`);
    } else {
      out.push(`    주의: ${v} 4장 — ${set.map(where).join(', ')}. 한 묶음이 아니라 효과를 아는 사람에게 다른 정답으로 보인다 (검증기는 이걸 보지 않는다)`);
    }
  }
  if (labels) {
    labels.forEach((label, gi) => {
      const mine = cards.filter((g) => groupOf.get(g.id) === gi);
      const shared = [...by].filter(([, s]) => mine.every((g) => s.includes(g)));
      for (const [v, s] of shared) {
        const others = s.filter((g) => groupOf.get(g.id) !== gi);
        out.push(`  묶음 ${gi}(${label}) 넷 다 ${v}: ${others.length === 0 ? '판 위 다른 카드 없음' : `다른 카드 ${others.map(where).join(', ')} (함정·loose 후보)`}`);
      }
    });
  }
  const up = cards.filter((g) => fx.get(g.id)!.upgrade.slots || fx.get(g.id)!.upgrade.statuses);
  if (wiki) {
    out.push(`  강화판 확인: ${up.length === 0 ? '편성 번호·상태 효과가 강화로 바뀌는 카드 없음' : `${up.length}장. 라벨이 이 값 기준이면 강화판에서도 참인지 본다`}`);
    for (const g of up) {
      const u = fx.get(g.id)!.upgrade;
      out.push(`    ${where(g)}${u.slots ? ` — 편성 ${u.slots}` : ''}${u.statuses ? ` — 상태 효과(위키 표기) ${u.statuses}` : ''}`);
    }
    const noWiki = cards.filter((g) => fx.get(g.id)!.wikiBaseSlots === undefined);
    if (noWiki.length > 0) out.push(`    위키 항목을 못 찾은 카드: ${noWiki.map((g) => g.nameKo).join(', ')}`);
  }
  return [...out, ...wikiNote(wiki)];
}
