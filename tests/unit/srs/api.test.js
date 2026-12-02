import { describe, expect, it } from 'vitest';
import * as srs from '../../../src/app/srs/index.js';
import { at, setup } from './fixture.js';

process.env.TZ = 'America/New_York';

describe('SRS API (§4.2)', () => {
  it('exports every function of the table', () => {
    for (const name of ['grade', 'preview', 'retrievability', 'stability', 'memory', 'todayQueue', 'togetherQueue',
      'newPerDay', 'setNewPerDay', 'listeningOn', 'setListening', 'markKnown', 'restoreKnown', 'knownList',
      'skipToday', 'undoSkip', 'skippedList', 'addExtraNew', 'dayKey', 'lastStudied', 'estimate']) {
      expect(typeof srs[name], name).toBe('function');
    }
  });

  it('estimates the day setting and today\'s queue together', () => {
    setup();
    expect(srs.estimate('vi', { now: at(2026, 12, 2, 9) })).toEqual({ day: 25, today: 4 });
  });
});
