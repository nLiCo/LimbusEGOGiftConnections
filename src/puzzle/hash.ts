import { normalizeKey } from '../keys.ts';

// 브라우저(T6)에서도 쓰므로 Node 전용 API 없이 동기로 계산한다.
// cyrb53 (53비트 비암호 해시). 진행 저장이 퍼즐 변경을 알아채는 용도라 충돌 내성은 이 정도면 충분하다.
function cyrb53(str: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * 퍼즐 해시 (D-009). 대상은 `groups[i].members`(묶음 순서 포함)뿐이다.
 * 라벨·해설·제목·번호·판정 규칙을 고쳐도 같고, members 순서를 바꾸면 달라진다.
 * members는 normalizeKey로 정규화해서 따옴표·대소문자 표기만 고친 경우는 같은 값이다.
 */
export function puzzleHash(puzzle: { groups: { members: string[] }[] }): string {
  const canon = JSON.stringify(puzzle.groups.map((g) => g.members.map(normalizeKey)));
  return cyrb53(canon).toString(16).padStart(14, '0');
}
