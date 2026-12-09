import { describe, expect, it } from 'vitest';
import { normalizeKey } from './keys.ts';

describe('normalizeKey', () => {
  it('둥근 작은따옴표를 곧은 따옴표로 바꾼다', () => {
    expect(normalizeKey('Rosa\u2019s Gift')).toBe("rosa's gift");
    expect(normalizeKey('\u2018Quoted\u2019')).toBe("'quoted'");
  });

  it('소문자로 만든다', () => {
    expect(normalizeKey('Tango Marinade (MD)')).toBe('tango marinade (md)');
  });

  it('앞뒤 공백을 지우고 안쪽 공백은 둔다', () => {
    expect(normalizeKey('  Tango  Marinade \t\n')).toBe('tango  marinade');
  });

  it('곧은 따옴표·큰따옴표는 그대로 둔다', () => {
    expect(normalizeKey(`It's "x"`)).toBe(`it's "x"`);
  });

  it('여러 번 적용해도 결과가 같다', () => {
    const once = normalizeKey(' Rosa\u2019s GIFT ');
    expect(normalizeKey(once)).toBe(once);
  });

  it('표기만 다른 두 키를 같게 만든다', () => {
    expect(normalizeKey('Rosa\u2019s Gift')).toBe(normalizeKey("rosa's gift "));
  });
});
