import { describe, it, expect } from 'vitest';
import { nextSchedule } from '../services/srs.service';

const DAY = 86400000;
describe('spaced repetition schedule', () => {
    it('again returns in 10 minutes at box 1', () => {
        expect(nextSchedule(4, 'again', 1000)).toEqual({ box: 1, due: 1000 + 600000 });
    });
    it('good advances one box and waits that many days', () => {
        expect(nextSchedule(1, 'good', 0)).toEqual({ box: 2, due: 2 * DAY });
    });
    it('easy advances two boxes, triple interval, capped at 5', () => {
        expect(nextSchedule(4, 'easy', 0)).toEqual({ box: 5, due: 15 * DAY });
    });
});
