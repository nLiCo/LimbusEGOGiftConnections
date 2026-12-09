import { defineConfig } from 'vitest/config';

// 루트는 저장소 최상위다. puzzles/가 루트 안에 있으므로 src/에서
// import.meta.glob('../puzzles/*.json')으로 퍼즐을 가져올 수 있다 (T7).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
  },
});
