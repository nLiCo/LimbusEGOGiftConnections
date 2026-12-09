// LocalizeLimbusCompany 클라이언트 텍스트에서 기프트 이름·ID와 테마팩 이름을 뽑는다 (T3, D-013).
// 이 파일은 파일 입출력 없이 이미 읽은 데이터만 다룬다. 받기·쓰기는 fetch-localize.ts가 한다.
import { normalizeKey } from '../src/keys.ts';

export interface LocalizeEntry {
  id: number;
  name: string;
  desc?: string;
}

export interface LocalizeFile {
  lang: 'KR' | 'EN';
  /** 파일 이름 (예: `EGOgift_MirrorDungeon.json`). 우선순위 판정에만 쓴다. */
  file: string;
  dataList: LocalizeEntry[];
}

/** data/raw/localize-<커밋해시>.json의 gifts 항목 (D-013). 값은 파일 그대로다. */
export interface GiftName {
  id: number;
  nameKo: string;
  nameEn: string;
  descKo: string;
}

export interface BuiltNames {
  gifts: GiftName[];
  /** 영어 파일에는 있는데 한국어 파일에 없어서 뺀 ID */
  missingKo: number[];
  /** 한국어 파일에는 있는데 영어 파일에 없어서 뺀 ID */
  missingEn: number[];
  warnings: string[];
}

/** 이 값 이상이면 강화판(+는 1xxxx, ++는 2xxxx)이다. */
const UPGRADED_ID_MIN = 10000;
/** 이 이상이면 거울 던전판 기본 ID(9xxx)다. */
const MIRROR_ID_MIN = 9000;

/** BOM을 벗기고 `dataList`를 읽는다. 비었거나 없으면 빈 배열이다. */
export function parseLocalizeJson(text: string): LocalizeEntry[] {
  const json = JSON.parse(text.replace(/^﻿/, '')) as { dataList?: LocalizeEntry[] };
  return json.dataList ?? [];
}

/** 파일 우선순위. 낮을수록 먼저 쓴다. */
function rank(file: string): number {
  if (file.includes('MirrorDungeon')) return 0;
  if (file === 'EGOgift.json') return 2; // 번역 안 된 한국어 이름이 섞여 있다
  return 1;
}

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

interface Picked {
  entry: LocalizeEntry;
  file: string;
  rank: number;
}

function pickByLang(files: LocalizeFile[], lang: 'KR' | 'EN', warnings: string[]): Map<number, LocalizeEntry> {
  const ordered = files
    // EgoGiftCategory.json 같은 다른 파일이 섞이지 않게 대소문자까지 맞춘다.
    .filter((f) => f.lang === lang && f.file.startsWith('EGOgift'))
    .sort((a, b) => rank(a.file) - rank(b.file) || byCodeUnit(a.file, b.file));

  const picked = new Map<number, Picked>();
  for (const f of ordered) {
    const r = rank(f.file);
    for (const entry of f.dataList) {
      if (entry.id >= UPGRADED_ID_MIN) continue;
      const prev = picked.get(entry.id);
      if (!prev) {
        picked.set(entry.id, { entry, file: f.file, rank: r });
      } else if (prev.rank === r && (prev.entry.name !== entry.name || prev.entry.desc !== entry.desc)) {
        warnings.push(
          `${lang} ${entry.id}: 같은 순위의 ${prev.file}와 ${f.file} 값이 다르다. ${prev.file} 값을 쓴다.`,
        );
      }
    }
  }
  return new Map([...picked].map(([id, p]) => [id, p.entry]));
}

/**
 * 기본 ID 기프트의 `id → { nameKo, nameEn, descKo }`를 만든다 (DATA.md 2절).
 * 규칙: 강화판 제외, MirrorDungeon 파일 우선, `EGOgift.json`은 맨 나중, 한국어·영어 양쪽에 있는 ID만.
 * 값은 파일 그대로다 (앞뒤 공백도 고치지 않는다).
 */
export function buildGiftNames(files: LocalizeFile[]): BuiltNames {
  const warnings: string[] = [];
  const kr = pickByLang(files, 'KR', warnings);
  const en = pickByLang(files, 'EN', warnings);

  const gifts: GiftName[] = [];
  for (const [id, k] of kr) {
    const e = en.get(id);
    if (!e) continue;
    gifts.push({ id, nameKo: k.name, nameEn: e.name, descKo: k.desc ?? '' });
  }
  gifts.sort((a, b) => a.id - b.id);

  const missingKo = [...en.keys()].filter((id) => !kr.has(id)).sort((a, b) => a - b);
  const missingEn = [...kr.keys()].filter((id) => !en.has(id)).sort((a, b) => a - b);
  return { gifts, missingKo, missingEn, warnings };
}

/** `KR/MirrorDungeonTheme-*.json`에서 테마팩 `id → 한국어 이름`을 만든다. 값은 그대로다. */
export function buildThemePacks(entries: LocalizeEntry[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of [...entries].sort((a, b) => a.id - b.id)) out[String(e.id)] = e.name;
  return out;
}

/**
 * 위키 영어 이름으로 기프트 ID를 찾는다 (`normalizeKey`로 비교).
 * 9xxx가 하나 걸리면 그것을, 9xxx가 없고 하나만 걸리면 그것을 쓴다.
 * 없으면 undefined. 후보가 모호하면(9xxx가 둘 이상, 또는 9xxx 없이 둘 이상) 던진다 (D-008).
 */
export function resolveGiftId(gifts: GiftName[], nameEn: string): number | undefined {
  const key = normalizeKey(nameEn);
  const ids = gifts.filter((g) => normalizeKey(g.nameEn) === key).map((g) => g.id).sort((a, b) => a - b);
  const mirror = ids.filter((id) => id >= MIRROR_ID_MIN);
  const candidates = mirror.length > 0 ? mirror : ids;
  if (candidates.length > 1) {
    throw new Error(`영어 이름 "${nameEn}"에 ID가 둘 이상 걸린다: ${candidates.join(', ')}`);
  }
  return candidates[0];
}
