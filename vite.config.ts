import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { puzzleGiftsPlugin } from './scripts/vite-puzzle-gifts.ts';

// 루트는 저장소 최상위다. puzzles/가 루트 안에 있으므로 src/에서
// import.meta.glob('../puzzles/*.json')으로 퍼즐을 가져온다.
// 기프트는 puzzleGiftsPlugin이 퍼즐에 쓰인 것만 골라 virtual:puzzle-gifts로 낸다 (D-021).
export default defineConfig({
  plugins: [puzzleGiftsPlugin({ root: fileURLToPath(new URL('.', import.meta.url)) })],
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
  },
});
