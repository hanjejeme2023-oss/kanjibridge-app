import { beforeEach, describe, expect, it } from 'vitest';
import { at, setup, wid } from './fixture.js';
import { canUndo, gradeWithHistory, undo } from '../../../src/app/srs/undo.js';
import { getCard } from '../../../src/app/srs/store.js';

process.env.TZ = 'Asia/Tokyo';

const key = `${wid(1)}:vi:r`;
let env;
beforeEach(() => { env = setup(); });

describe('undo: the 04:00 day boundary, Asia/Tokyo (§9.1)', () => {
  it('uses the Tokyo time zone', () => {
    expect(new Date(Date.UTC(2026, 0, 15, 12)).getTimezoneOffset()).toBe(-540);
  });

  it('a grade at 03:59, undo at 04:00: nothing happens', () => {
    const t = at(2027, 1, 1, 3, 59);
    gradeWithHistory(key, 3, { now: new Date(t), clickedAt: new Date(t) });
    expect(canUndo(t)).toBe(true);
    expect(undo(at(2027, 1, 1, 4, 0))).toBeNull();
    expect(getCard(key)).not.toBeNull();
    expect(env.storage.getItem('kb_srs_undo')).toBeNull();
  });

  it('a grade revealed at 03:59 and clicked at 04:01 belongs to the new day', () => {
    gradeWithHistory(key, 3, { now: new Date(at(2027, 1, 1, 3, 59)), clickedAt: new Date(at(2027, 1, 1, 4, 1)) });
    expect(env.storage.json('kb_srs_undo').day).toBe('2027-01-01');
    expect(undo(at(2027, 1, 1, 4, 2))).not.toBeNull();
    expect(getCard(key)).toBeNull();
  });
});
