import test from 'node:test';
import assert from 'node:assert/strict';
import { createFlightTuner } from '../flight-tuning.js';

const normal = {pixelCap:2, labelShift:0};
const labels = {pixelCap:2, labelShift:1};
const make = options => createFlightTuner({enabled:true, dpr:2, ...options});

function flight(t, ms, count = 1) {
  for (let n = 0; n < count; n++) {
    const start = t.begin();
    for (let i = 0; i <= 120; i++) t.frame(i * ms);
    assert.deepEqual(t.profile(), start);
    t.end();
  }
}

test('disabled by default, no storage or rendering changes', () => {
  let accesses = 0;
  const t = createFlightTuner({storage:{
    getItem() { accesses++; }, setItem() { accesses++; },
  }});
  flight(t, 100, 8);
  assert.deepEqual(t.profile(), normal);
  assert.equal(t.stats().history.length, 0);
  assert.equal(accesses, 0);
});

test('measures RAF timings, recurring hitches and bounded history', () => {
  const t = make();
  flight(t, 16, 12);
  t.begin();
  let now = 0;
  t.frame(now);
  for (let i = 0; i < 100; i++) t.frame(now += i % 10 ? 16 : 80);
  t.end();
  const {history} = t.stats();
  assert.equal(history.length, 8);
  assert.deepEqual(history.at(-1), {
    level:0, frames:100, medianMs:16, p95Ms:80, fps:44.6, costMs:35.2,
  });
  history.at(-1).level = 99;
  assert.equal(t.stats().history.at(-1).level, 0);
  assert.deepEqual(t.profile(), normal);
});

test('hidden, stalled, interrupted, reduced-motion and invalid flights are excluded', () => {
  const page = new EventTarget();
  const t = make({page});
  for (const event of ['hidden', 'tab switch', 'suspended', 'cancel', 'restart', 6000, NaN, 2400, 2300]) {
    t.begin();
    for (let i = 0; i <= 40; i++) t.frame(i * 60);
    if (event === 'hidden') page.hidden = true;
    if (event === 'tab switch') page.dispatchEvent(new Event('visibilitychange'));
    if (event === 'suspended') t.frame(2460, false);
    if (event === 'restart') t.begin();
    if (typeof event === 'number') t.frame(event);
    t.end(event !== 'cancel');
    page.hidden = false;
  }
  assert.equal(t.stats().skipped, 10);
  assert.equal(t.stats().history.length, 0);
  assert.deepEqual(t.profile(), normal);
  flight(t, 18);
  assert.equal(t.stats().history.length, 1);
});

test('requires sustained pressure, probes labels first, accepts a measured win', () => {
  const t = make();
  flight(t, 55);
  flight(t, 33);
  flight(t, 55);
  assert.deepEqual(t.profile(), normal);
  flight(t, 55);
  assert.deepEqual(t.profile(), labels);
  assert.equal(t.stats().level, 0);
  flight(t, 41);
  assert.equal(t.stats().level, 0);
  flight(t, 39);
  assert.equal(t.stats().level, 1);
  assert.equal(t.stats().trial, null);
  // Six steady flights are enough to clear cooldown and try more detail.
  flight(t, 30, 5);
  assert.deepEqual(t.profile(), labels);
  flight(t, 30);
  assert.deepEqual(t.profile(), normal);
  flight(t, 36, 2);
  assert.equal(t.stats().level, 0);
});

test('rejects noise and regressions, retests only after cooldown, skips redundant caps', () => {
  const t = make({dpr:1.375});
  flight(t, 55, 2);
  flight(t, 53, 2);
  assert.deepEqual(t.profile(), normal);
  flight(t, 60, 5);
  assert.deepEqual(t.profile(), normal);
  flight(t, 60);
  assert.deepEqual(t.profile(), {pixelCap:1.25, labelShift:1});
  flight(t, 85);
  assert.equal(t.stats().reason, 'rolled back');
  assert.deepEqual(t.profile(), normal);
  flight(t, 60, 6);
  assert.deepEqual(t.profile(), {pixelCap:1, labelShift:1});
  flight(t, 50, 20);
  assert.equal(t.stats().level, 3);
  assert.equal(t.stats().trial, null);
  assert.equal(t.profile().pixelCap, 1);
  flight(t, 30, 4);
  assert.equal(t.profile().pixelCap, 1.25);
  flight(t, 51);
  assert.equal(t.profile().pixelCap, 1);
});

test('never downscales below native DPR 1, returns to winner on interrupted trial', () => {
  const t = make({dpr:1});
  flight(t, 85, 2);
  t.begin();
  t.end(false);
  assert.deepEqual(t.profile(), normal);
  flight(t, 85, 2);
  flight(t, 55, 14);
  assert.deepEqual(t.profile(), labels);
  assert.equal(t.stats().trial, null);
});

test('persists only measured winners, handles changed display, corrupted or blocked storage', () => {
  let saved;
  const storage = {getItem:() => saved, setItem:(_, value) => { saved = value; }};
  const t = make({storage});
  flight(t, 64, 2);
  flight(t, 35);
  assert.deepEqual(make({storage}).profile(), normal);
  flight(t, 35);
  const resumed = make({storage});
  assert.deepEqual(resumed.profile(), labels);
  assert.deepEqual(resumed.stats().history, t.stats().history);
  assert.equal(resumed.stats().cooldown, 2);
  assert.deepEqual(make({storage, dpr:1}).profile(), normal);
  saved = JSON.stringify({...JSON.parse(saved), level:999});
  assert.deepEqual(make({storage}).profile(), normal);
  saved = '{';
  assert.deepEqual(make({storage}).profile(), normal);
  const fail = () => { throw Error('no storage'); };
  const local = make({storage:{getItem:fail, setItem:fail}});
  flight(local, 70, 2);
  flight(local, 33, 2);
  assert.deepEqual(local.profile(), labels);
});
