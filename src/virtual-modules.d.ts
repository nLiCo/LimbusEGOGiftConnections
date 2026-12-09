// scripts/vite-puzzle-gifts.ts가 빌드 때 만드는 모듈 (D-021).
declare module 'virtual:puzzle-gifts' {
  import type { Gift } from './types.ts';
  /** 퍼즐 members가 가리키는 기프트만. descKo는 없다. */
  const gifts: Gift[];
  export default gifts;
}
