// Anki v3 SM-2, port of X7. All four ratings are manual. D84 uses the same
// seeded fuzz. D85 includes early reviews in type 1. Options are per instance.
import { dayNumber, dayStartOfNumber, nextDayStart } from '../app/srs/day.js';
export const MINUTE = 60_000;
export const DAY_MS = 86_400_000;
export const DURATION_CAP = 120;
export const State = {
  New: 0,
  Learning: 1,
  Review: 2,
  Relearning: 3
};
export const Rating = {
  Again: 1,
  Hard: 2,
  Good: 3,
  Easy: 4
};
export const newCard = (due = 0)=>({
    state: State.New,
    due,
    ivl: 0,
    ease: 0,
    reps: 0,
    lapses: 0,
    left: 0,
    last: 0
  });
export const DEFAULT_CONFIG = Object.freeze({
  learningSteps: [
    1,
    10
  ],
  graduatingInterval: 1,
  easyInterval: 4,
  startingEase: 2.5,
  easyBonus: 1.3,
  intervalModifier: 1.0,
  hardInterval: 1.2,
  relearningSteps: [
    10
  ],
  newInterval: 0,
  minimumInterval: 1,
  maximumInterval: 36500,
  leechThreshold: 8,
  fuzz: true
});
export const LEARN_AHEAD_SECS = 20 * 60;
export const EASE_AGAIN = -0.2;
export const EASE_HARD = -0.15;
export const EASE_EASY = 0.15;
export const MIN_EASE = 1.3;
export const YOUNG_DAYS = 21;
export const BIRTH_INTERVAL = 7;
const FUZZ_RANGES = [
  {
    start: 2.5,
    end: 7.0,
    factor: 0.15
  },
  {
    start: 7.0,
    end: 20.0,
    factor: 0.1
  },
  {
    start: 20.0,
    end: Infinity,
    factor: 0.05
  }
];
function fuzzDelta(interval) {
  if (interval < 2.5) return 0;
  return FUZZ_RANGES.reduce((delta, r)=>delta + r.factor * Math.max(0, Math.min(interval, r.end) - r.start), 1);
}
const clampN = (v, min, max)=>Math.min(max, Math.max(min, v));
const round = Math.round;
function constrainedFuzzBounds(interval, minimum, maximum) {
  minimum = Math.min(minimum, maximum);
  interval = clampN(interval, minimum, maximum);
  const delta = fuzzDelta(interval);
  let lower = clampN(round(interval - delta), minimum, maximum);
  let upper = clampN(round(interval + delta), minimum, maximum);
  if (upper === lower && upper > 2 && upper < maximum) upper = lower + 1;
  return [
    lower,
    upper
  ];
}
export function withReviewFuzz(factor, interval, minimum, maximum) {
  if (factor === null) return clampN(round(interval), minimum, maximum);
  const [lower, upper] = constrainedFuzzBounds(interval, minimum, maximum);
  return Math.floor(lower + factor * (1 + upper - lower));
}
function hash(text) {
  let h = 0x811c9dc5;
  for(let i = 0; i < text.length; i++)h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
export function seededUnit(text, n = 0) {
  let a = hash(text) + n >>> 0;
  a = a + 0x6d2b79f5 >>> 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const DAY_SECS = 86400;
const HOUR_SECS = 3600;
const YEAR_SECS = 365 * 86400;
const MONTH_SECS = YEAR_SECS / 12;
const tenth = (v)=>String(Math.round(v * 10) / 10);
export function intervalLabel(secs) {
  if (secs === 0) return '';
  const abs = Math.abs(secs);
  const text = abs < 60 ? `${Math.round(abs)}s` : abs < HOUR_SECS ? `${Math.round(abs / 60)}m` : abs < DAY_SECS ? `${tenth(abs / HOUR_SECS)}h` : abs < MONTH_SECS ? `${Math.round(abs / DAY_SECS)}d` : abs < YEAR_SECS ? `${tenth(abs / MONTH_SECS)}mo` : `${tenth(abs / YEAR_SECS)}y`;
  return secs < LEARN_AHEAD_SECS ? `<${text}` : text;
}
export function cardStage(card) {
  if (!card || card.state === State.New) return 'new';
  if (card.state === State.Learning || card.state === State.Relearning) return 'learning';
  return card.ivl < YOUNG_DAYS ? 'young' : 'mature';
}
export function daysOverdue(card, now) {
  if (card.state === State.New) return 0;
  if (card.state === State.Review) return Math.max(0, dayNumber(now) - dayNumber(card.due));
  return Math.max(0, Math.floor((now - card.due) / DAY_MS));
}
export const dueDay = (card)=>dayNumber(card.due);
export function isCard(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const c = v;
  const ints = [
    'due',
    'ivl',
    'ease',
    'reps',
    'lapses',
    'left',
    'last'
  ].every((k)=>Number.isInteger(c[k]) && c[k] >= 0);
  return ints && [
    0,
    1,
    2,
    3
  ].includes(c.state) && (c.born === undefined || c.born === 1) && (c.leech === undefined || c.leech === 1);
}

export function createScheduler(options = {}) {
  const config = { dayStart: 4, EASE_AGAIN, EASE_HARD, EASE_EASY, MIN_EASE, ...DEFAULT_CONFIG, ...options };
  const fuzzFactor = (key, reps)=>config.fuzz ? seededUnit(key, reps) : null;
  function learningFuzz(factor, secs) {
    if (factor === null) return secs;
    const upper = secs + Math.floor(Math.min(secs * 0.25, 300));
    return secs >= upper ? secs : secs + Math.floor(factor * (upper - secs));
  }

  const toSecs = (minutes)=>Math.floor(minutes * 60);
  const roundInDays = (secs)=>secs > DAY_SECS ? Math.round(secs / DAY_SECS) * DAY_SECS : secs;
  function stepIndex(steps, left) {
    const total = steps.length;
    return Math.min(Math.max(0, total - left % 1000), Math.max(0, total - 1));
  }
  const secsAt = (steps, i)=>steps[i] === undefined ? null : toSecs(steps[i]);
  const againDelay = (steps)=>secsAt(steps, 0);
  const goodDelay = (steps, left)=>secsAt(steps, stepIndex(steps, left) + 1);
  const remainingForGood = (steps, left)=>Math.max(0, steps.length - (stepIndex(steps, left) + 1));
  function hardDelay(steps, left) {
    const i = stepIndex(steps, left);
    const current = secsAt(steps, i) ?? (steps.length ? toSecs(steps[0]) : null);
    if (current === null) return null;
    if (i !== 0) return current;
    const next = secsAt(steps, 1);
    return next !== null ? roundInDays(Math.floor((current + next) / 2)) : roundInDays(Math.min(Math.floor(current * 3 / 2), current + DAY_SECS));
  }
  const daysLate = (r)=>r.elapsed - r.ivl;
  function minMax(minimum) {
    const maximum = Math.max(1, config.maximumInterval);
    return [
      clampN(minimum, 1, maximum),
      maximum
    ];
  }
  function constrainPassing(factor, interval, minimum, fuzz) {
    interval *= config.intervalModifier;
    const [min, max] = minMax(minimum);
    return fuzz ? withReviewFuzz(factor, interval, min, max) : clampN(round(interval), min, max);
  }
  function passingIntervals(r, factor) {
    const ease = r.ease;
    if (daysLate(r) < 0) {
      const scheduled = Math.max(r.ivl, 1);
      const elapsed = r.elapsed;
      const hard = constrainPassing(factor, Math.max(elapsed * config.hardInterval, scheduled * (config.hardInterval / 2)), 0, false);
      const good = constrainPassing(factor, Math.max(elapsed * ease, scheduled), 0, false);
      const reduced = config.easyBonus - (config.easyBonus - 1) / 2;
      const easy = constrainPassing(factor, Math.max(elapsed * ease, scheduled) * reduced, 0, false);
      return [
        hard,
        good,
        easy
      ];
    }
    const current = Math.max(r.ivl, 1);
    const late = Math.max(daysLate(r), 0);
    const hardFactor = config.hardInterval;
    const hardMin = hardFactor <= 1 ? 0 : r.ivl + 1;
    const hard = constrainPassing(factor, current * hardFactor, hardMin, true);
    const goodMin = hardFactor <= 1 ? r.ivl + 1 : hard + 1;
    const good = constrainPassing(factor, (current + late / 2) * ease, goodMin, true);
    const easy = constrainPassing(factor, (current + late) * ease * config.easyBonus, good + 1, true);
    return [
      hard,
      good,
      easy
    ];
  }
  function leechMet(lapses, threshold) {
    if (threshold <= 0) return false;
    const half = Math.max(1, Math.ceil(threshold / 2));
    return lapses >= threshold && (lapses - threshold) % half === 0;
  }
  function failingInterval(r, factor) {
    const [min, max] = minMax(config.minimumInterval);
    return Math.max(1, round(withReviewFuzz(factor, Math.max(r.ivl, 1) * (config.newInterval / 100), min, max)));
  }
  function graduate(days, factor) {
    const [min, max] = minMax(1);
    return {
      k: 'review',
      rev: {
        ivl: withReviewFuzz(factor, Math.max(1, round(days)), min, max),
        elapsed: 0,
        ease: config.startingEase,
        lapses: 0,
        leeched: false
      }
    };
  }
  function nextLearn(rs, rating, factor) {
    const steps = config.learningSteps;
    const left = rs.k === 'new' ? steps.length : rs.left;
    if (rating === Rating.Again) {
      const delay = againDelay(steps);
      return delay === null ? graduate(config.graduatingInterval, factor) : {
        k: 'learn',
        left: steps.length,
        secs: delay
      };
    }
    if (rating === Rating.Hard) {
      const delay = hardDelay(steps, left);
      return delay === null ? graduate(config.graduatingInterval, factor) : {
        k: 'learn',
        left,
        secs: delay
      };
    }
    if (rating === Rating.Good) {
      const delay = goodDelay(steps, left);
      return delay === null ? graduate(config.graduatingInterval, factor) : {
        k: 'learn',
        left: remainingForGood(steps, left),
        secs: delay
      };
    }
    const [min, max] = minMax(1);
    return {
      k: 'review',
      rev: {
        ivl: withReviewFuzz(factor, config.easyInterval, min, max),
        elapsed: 0,
        ease: config.startingEase,
        lapses: 0,
        leeched: false
      }
    };
  }
  function nextReview(r, rating, factor) {
    if (rating === Rating.Again) {
      const lapses = r.lapses + 1;
      const again = {
        ivl: failingInterval(r, factor),
        elapsed: 0,
        ease: Math.max(r.ease + config.EASE_AGAIN, config.MIN_EASE),
        lapses,
        leeched: leechMet(lapses, config.leechThreshold)
      };
      const delay = againDelay(config.relearningSteps);
      return delay === null ? {
        k: 'review',
        rev: again
      } : {
        k: 'relearn',
        left: config.relearningSteps.length,
        secs: delay,
        rev: again
      };
    }
    const [hard, good, easy] = passingIntervals(r, factor);
    if (rating === Rating.Hard) return {
      k: 'review',
      rev: {
        ...r,
        ivl: hard,
        elapsed: 0,
        ease: Math.max(r.ease + config.EASE_HARD, config.MIN_EASE)
      }
    };
    if (rating === Rating.Good) return {
      k: 'review',
      rev: {
        ...r,
        ivl: good,
        elapsed: 0
      }
    };
    return {
      k: 'review',
      rev: {
        ...r,
        ivl: easy,
        elapsed: 0,
        ease: r.ease + config.EASE_EASY
      }
    };
  }
  function nextRelearn(rs, rating, factor) {
    const steps = config.relearningSteps;
    const r = rs.rev;
    if (rating === Rating.Again) {
      const delay = againDelay(steps);
      const rev = {
        ...r,
        ivl: Math.max(1, failingInterval(r, factor)),
        elapsed: 0
      };
      return delay === null ? {
        k: 'review',
        rev: r
      } : {
        k: 'relearn',
        left: steps.length,
        secs: delay,
        rev
      };
    }
    if (rating === Rating.Hard) {
      const delay = hardDelay(steps, rs.left);
      return delay === null ? {
        k: 'review',
        rev: r
      } : {
        k: 'relearn',
        left: rs.left,
        secs: delay,
        rev: {
          ...r,
          elapsed: 0
        }
      };
    }
    if (rating === Rating.Good) {
      const delay = goodDelay(steps, rs.left);
      return delay === null ? {
        k: 'review',
        rev: r
      } : {
        k: 'relearn',
        left: remainingForGood(steps, rs.left),
        secs: delay,
        rev: {
          ...r,
          elapsed: 0
        }
      };
    }
    return {
      k: 'review',
      rev: {
        ...r,
        ivl: r.ivl + 1,
        elapsed: 0
      }
    };
  }
  function next(rs, rating, factor) {
    if (rs.k === 'new' || rs.k === 'learn') return nextLearn(rs, rating, factor);
    if (rs.k === 'review') return nextReview(rs.rev, rating, factor);
    return nextRelearn(rs, rating, factor);
  }
  function toState(card, now) {
    if (!card || card.state === State.New) return {
      k: 'new'
    };
    const secs = card.last ? Math.max(0, Math.round((card.due - card.last) / 1000)) : 0;
    const today = dayNumber(now, config.dayStart);
    const dueDay = dayNumber(card.due, config.dayStart);
    const rev = {
      ivl: card.ivl,
      elapsed: card.state === State.Review ? Math.max(0, today - (dueDay - card.ivl)) : 0,
      ease: card.ease / 1000,
      lapses: card.lapses,
      leeched: false
    };
    return card.state === State.Learning ? {
      k: 'learn',
      left: card.left,
      secs
    } : card.state === State.Review ? {
      k: 'review',
      rev
    } : {
      k: 'relearn',
      left: card.left,
      secs,
      rev
    };
  }
  function span(secs, now) {
    const until = Math.max(0, Math.floor((nextDayStart(now, config.dayStart) - now) / 1000));
    return secs >= until ? {
      days: Math.floor((secs - until) / DAY_SECS) + 1
    } : {
      secs
    };
  }
  const spanSecs = (s)=>'secs' in s ? s.secs : s.days * DAY_SECS;
  function intervalOf(rs, now) {
    if (rs.k === 'new') return {
      secs: 0
    };
    if (rs.k === 'review') return {
      days: rs.rev.ivl
    };
    return span(rs.secs, now);
  }
  const revlogInterval = (s)=>'days' in s ? s.days : -s.secs;
  function applyState(card, rs, key, now) {
    const base = card ? {
      ...card
    } : newCard();
    const out = {
      ...base,
      reps: base.reps + 1,
      last: now
    };
    if (rs.k === 'review') {
      Object.assign(out, {
        state: State.Review,
        ivl: rs.rev.ivl,
        due: dayStartOfNumber(dayNumber(now, config.dayStart) + rs.rev.ivl, config.dayStart),
        ease: Math.round(rs.rev.ease * 1000),
        lapses: rs.rev.lapses,
        left: 0
      });
      if (rs.rev.leeched) out.leech = 1;
      return out;
    }
    if (rs.k === 'new') return out;
    const sp = span(rs.secs, now);
    out.due = 'secs' in sp ? now + learningFuzz(fuzzFactor(key, base.reps), sp.secs) * 1000 : dayStartOfNumber(dayNumber(now, config.dayStart) + sp.days, config.dayStart);
    out.left = rs.left;
    if (rs.k === 'learn') {
      Object.assign(out, {
        state: State.Learning,
        ivl: 0
      });
    } else {
      Object.assign(out, {
        state: State.Relearning,
        ivl: rs.rev.ivl,
        ease: Math.round(rs.rev.ease * 1000),
        lapses: rs.rev.lapses
      });
      if (rs.rev.leeched) out.leech = 1;
    }
    return out;
  }
  function answerCard(card, key, rating, now) {
    const factor = fuzzFactor(key, card?.reps ?? 0);
    const current = toState(card, now);
    const after = next(current, rating, factor);
    const updated = applyState(card, after, key, now);
    const lastIvl = current.k === 'new' ? 0 : current.k === 'review' ? current.rev.ivl : -(card && card.last ? Math.round((card.due - card.last) / 1000) : current.secs);
    return {
      card: updated,
      entry: {
        at: now,
        rating,
        ivl: revlogInterval(intervalOf(after, now)),
        lastIvl,
        ease: after.k === 'review' || after.k === 'relearn' ? updated.ease : 0,
        type: current.k === 'review' ? 1 : current.k === 'relearn' ? 2 : 0
      }
    };
  }
  function previewIntervals(card, key, now) {
    const factor = fuzzFactor(key, card?.reps ?? 0);
    const current = toState(card, now);
    return [
      1,
      2,
      3,
      4
    ].map((rating)=>{
      const secs = spanSecs(intervalOf(next(current, rating, factor), now));
      return {
        rating,
        secs,
        label: intervalLabel(secs)
      };
    });
  }

  return { answerCard, previewIntervals, fuzzFactor };
}
export const { answerCard, previewIntervals } = createScheduler();
