/**
 * 위키 키·이름 비교용 정규화 (D-008).
 * 둥근 작은따옴표(’ ‘)를 '로 바꾸고, 앞뒤 공백을 지우고, 소문자로 만든다.
 */
export function normalizeKey(s: string): string {
  return s.replace(/[\u2018\u2019]/g, "'").trim().toLowerCase();
}
