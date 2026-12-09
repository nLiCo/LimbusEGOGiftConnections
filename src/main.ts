import './styles.css';
import { SAMPLE_GIFTS, SAMPLE_PUZZLES } from './fixtures/sample-puzzle.ts';
import { mount } from './ui/app.ts';

// T7에서 SAMPLE_*를 puzzles/*.json과 src/data/gifts.json으로 바꾼다.
mount(document.getElementById('app')!, { puzzles: SAMPLE_PUZZLES, gifts: SAMPLE_GIFTS });
