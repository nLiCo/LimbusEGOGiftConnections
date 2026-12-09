import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { puzzleGiftsPlugin } from './scripts/vite-puzzle-gifts.ts';

// GitHub Pages 프로젝트 사이트는 https://<사용자>.github.io/LimbusEGOGiftConnections/ 하위 경로다 (D-032).
// 빌드와 미리보기(vite preview)는 production 모드라 이 경로를 쓰고, 개발 서버와 Vitest는 루트에서 뜬다 (D-033).
// preview도 command가 'serve'이므로 command가 아니라 mode로 가른다.
const PAGES_BASE = '/LimbusEGOGiftConnections/';

// 루트는 저장소 최상위다. puzzles/가 루트 안에 있으므로 src/에서
// import.meta.glob('../puzzles/*.json')으로 퍼즐을 가져온다.
// 기프트는 puzzleGiftsPlugin이 퍼즐에 쓰인 것만 골라 virtual:puzzle-gifts로 낸다 (D-021).
export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? PAGES_BASE : '/',
  plugins: [puzzleGiftsPlugin({ root: fileURLToPath(new URL('.', import.meta.url)) })],
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
  },
}));
