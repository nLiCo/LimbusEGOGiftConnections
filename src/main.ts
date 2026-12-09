import './styles.css';
import gifts from 'virtual:puzzle-gifts';
import type { Puzzle } from './types.ts';
import { mount } from './ui/app.ts';

// 퍼즐은 puzzles/*.json 전부, 기프트는 그 퍼즐들이 쓰는 것만 (D-021). 탭 순서는 퍼즐 번호 순.
const modules = import.meta.glob<Puzzle>('../puzzles/*.json', { eager: true, import: 'default' });
const puzzles = Object.values(modules).sort((a, b) => a.no - b.no);

mount(document.getElementById('app')!, { puzzles, gifts });
