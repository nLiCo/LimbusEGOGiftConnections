import type { Keyword } from '../types.ts';

// 화면에 보이는 키워드 한국어 이름. 영어 키워드와의 대응은 docs/DATA.md 4절 값 대응표 기준이고,
// 한국어 표기는 prototype/index.html이 쓰는 것과 같다. 11개 모두 그 표와 대조했다.
export const KEYWORD_KO: Record<Keyword, string> = {
  burn: '화상',
  bleed: '출혈',
  tremor: '진동',
  rupture: '파열',
  sinking: '침잠',
  poise: '호흡',
  charge: '충전',
  slash: '참격',
  pierce: '관통',
  blunt: '타격',
  none: '무키워드',
};

// 난이도 색 = 죄악 색 (D-006). 인덱스는 PuzzleGroup.level
export const LEVEL_EMOJI = ['🟨', '🟩', '🟦', '🟪'] as const;

export const GAME_TITLE = '림버스 기프트 커넥션';
