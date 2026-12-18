// Measure complete, visible flights. Only the next flight ever uses a new
// profile. Base imagery, travel duration and video playback are independent.
const STORE = 'roundtrip.flightTuning.v1';
const HISTORY = 8;
const round = n => Math.round(n * 10) / 10;

export function createFlightTuner({
  enabled = false, storage, dpr = globalThis.devicePixelRatio ?? 2, page = globalThis.document,
} = {}) {
  // Skip resolution steps that cannot affect this display.
  const levels = [{pixelCap:2, labelShift:0}, {pixelCap:2, labelShift:1}];
  for (const pixelCap of [1.5, 1.25, 1]) {
    if (pixelCap < dpr) levels.push({pixelCap, labelShift:1});
  }
  const validLevel = n => Number.isInteger(n) && n >= 0 && n < levels.length;
  let level = 0, cooldown = 0, history = [], reason = enabled ? 'baseline' : 'disabled';
  let trial = null, step = 1, streak = [], skipped = 0;
  let intervals = null, last = null, invalid = false;
  // A restart may reuse a proven profile, never a trial or half a flight.
  if (enabled) {
    try {
      if (storage === undefined) storage = globalThis.localStorage;
      const saved = JSON.parse(storage?.getItem(STORE) ?? 'null');
      if (saved?.tiers === levels.length && validLevel(saved.level) &&
          Number.isInteger(saved.cooldown) && saved.cooldown >= 0 && saved.cooldown <= 4 &&
          Array.isArray(saved.history) && saved.history.length <= HISTORY &&
          saved.history.every(s => s && validLevel(s.level) && Number.isInteger(s.frames) &&
            s.frames >= 12 && s.frames <= 4096 && [s.medianMs, s.p95Ms, s.fps, s.costMs]
              .every(n => Number.isFinite(n) && n > 0 && n <= 1000))) {
        ({level, cooldown, history} = saved);
        reason = 'restored';
      }
    } catch { /* Private browsing or corrupt local state. */ }
  }
  const active = () => trial?.level ?? level;
  const profile = () => ({...levels[active()]});
  function onVisibility() { invalid = true; }

  function begin() {
    if (enabled) {
      if (intervals) end(false);
      intervals = [];
      last = null;
      invalid = !!page?.hidden;
      page?.addEventListener?.('visibilitychange', onVisibility);
    }
    return profile();
  }

  // Invoke on each rendered animation frame, with an optional RAF timestamp (ms).
  function frame(now, visible = true) {
    if (!intervals || invalid) return;
    if (now === undefined) now = globalThis.performance.now();
    const delta = now - last;
    if (!visible || page?.hidden || !Number.isFinite(now) || now < 0 ||
        (last !== null && (delta < 1 || delta > 500)) || intervals.length >= 4096) {
      invalid = true;
      return;
    }
    if (last !== null) intervals.push(delta);
    last = now;
  }

  // Two slow flights earn a cheaper trial. Four smooth flights earn a
  // higher-detail trial. The gap between thresholds avoids toggling at 30 Hz.
  function adapt(cost) {
    if (trial) {
      const cheaper = trial.level > level;
      const regressed = cheaper ? cost > trial.baseline * 1.25 : cost > 44;
      if (!regressed && !trial.firstMs) {
        trial.firstMs = cost;
        return;
      }
      const mean = (trial.firstMs + cost) / 2;
      if (!regressed && (cheaper ? mean <= trial.baseline * .9 : mean <= 38)) {
        level = trial.level;
        step = 1;
        cooldown = 2;
        reason = cheaper ? 'improved cadence' : 'restored detail';
      } else {
        // Labels alone may make no difference when fill rate is the limit.
        // Return to the winner, then try the next cap only if still slow.
        step = cheaper && validLevel(trial.level + 1) ? step + 1 : 1;
        cooldown = 4;
        reason = 'rolled back';
      }
      trial = null;
      return;
    }
    if (cooldown) { cooldown--; return; }
    const slow = cost > 44;
    const target = slow ? level + step : level - 1;
    if ((!slow && cost > 34) || !validLevel(target)) { streak = []; return; }
    if (streak.length && (streak[0] > 44) !== slow) streak = [];
    streak.push(cost);
    if (streak.length >= (slow ? 2 : 4)) {
      trial = {level:target, baseline:round(streak.reduce((a,b) => a+b) / streak.length), firstMs:null};
      reason = slow ? 'testing cadence' : 'testing detail';
      streak = [];
    }
  }

  function end(completed = true) {
    if (!intervals) return;
    page?.removeEventListener?.('visibilitychange', onVisibility);
    const samples = intervals;
    intervals = null;
    const frames = samples.length;
    const elapsed = samples.reduce((a,b) => a+b, 0);
    if (!completed || invalid || page?.hidden || frames < 12 || elapsed < 1000) {
      skipped++;
      // Never keep a speculative profile indefinitely if flights are interrupted.
      if (trial) { trial = null; reason = 'trial interrupted'; }
      return;
    }
    samples.sort((a,b) => a-b);
    const medianMs = round(samples[Math.ceil(frames * .5) - 1]);
    const p95Ms = round(samples[Math.ceil(frames * .95) - 1]);
    const fps = round(1000 * frames / elapsed);
    // Include recurring hitches without tuning to a single long frame.
    const costMs = round(.7 * medianMs + .3 * p95Ms);
    history.push({level:active(), frames, medianMs, p95Ms, fps, costMs});
    if (history.length > HISTORY) history.shift();
    adapt(costMs);
    try {
      storage?.setItem(STORE, JSON.stringify({tiers:levels.length, level, cooldown, history}));
    } catch { /* In-memory tuning still works. */ }
  }

  function stats() {
    return {enabled, level, profile:profile(), trial:trial && {...trial}, reason, cooldown,
      skipped, history:history.map(s => ({...s}))};
  }
  return {begin, frame, end, profile, stats};
}
