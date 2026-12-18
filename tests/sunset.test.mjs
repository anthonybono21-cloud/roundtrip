import test from 'node:test';
import assert from 'node:assert/strict';
import { createSunsetPlanner } from '../sunset.js';

const MIN = 60000, DAY = 1440 * MIN;
const date = time => new Date('2026-03-20T' + time + 'Z');
// A uniform equinox day. At Greenwich the Sun sets due west at 18:03:20 UTC.
function equinox(t) {
  return {lat: 0, lng: 180 - (t.getTime() % DAY) * 360 / DAY};
}
function camera(lng = 0, lat = 0) {
  return {pose: {lat, lng, heading: 270, fov: 60}, tags: ['sunset-facing']};
}
function planner(cams, sunPosition = equinox) {
  return createSunsetPlanner({cams, sunPosition}).plan;
}
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) <= 1000, `${new Date(actual).toISOString()} vs ${expected.toISOString()}`);
}

test('strict follows only the descending sun and reports the next real opening', () => {
  const cam = camera();
  const plan = planner([cam]);
  const {now, next} = plan(date('06:00'));
  assert.deepEqual(now, []);
  assert.equal(next.cam, cam);
  near(next.startsAt, date('17:40'));
  near(next.at, date('18:03:20'));
  near(next.endsAt, date('18:08'));
  assert.deepEqual(plan(new Date(next.startsAt)).now, [next]);
  assert.deepEqual(plan(new Date(next.endsAt)).now, []);
  assert.equal(plan(date('21:00')).next.startsAt, next.startsAt + DAY);
});

test('golden expands both sides of the window while strict stays narrow', () => {
  const plan = planner([camera()]);
  for (const time of ['17:20', '18:12']) {
    assert.equal(plan(date(time), true).now.length, 1);
    assert.equal(plan(date(time), false).now.length, 0);
  }
  assert.equal(plan(date('16:00'), true).now.length, 0);
  assert.equal(plan(date('18:17'), true).now.length, 0);
});

test('UTC midnight, date line and advanced local horizons preserve the same event', () => {
  const cam = camera(-90);
  cam.sunset_view = {heading: 270, fov: 80, early_minutes: 5};
  const plan = planner([cam]);
  const before = plan(new Date('2026-03-19T23:58Z')).now[0];
  near(before.at, new Date('2026-03-19T23:58:20Z'));
  assert.deepEqual(plan(date('00:01')).now, [before]);
  assert.equal(plan(date('00:05')).now.length, 0);
  const edges = planner([camera(179.9), camera(-179.9)]);
  assert.equal(edges(date('06:03')).now.length, 2);
});

test('seasonal azimuth gates the actual field of view, including headings near north', () => {
  const southwest = camera(0, 40);
  southwest.pose.heading = 238;
  southwest.pose.fov = 25;
  const northwest = camera(0, 40);
  northwest.sunset_view = {heading: 302, fov: 25};
  const seasonal = lat => t => ({...equinox(t), lat});
  const first = lat => planner([southwest, northwest], seasonal(lat))(date('12:00')).next.cam;
  assert.equal(first(-23.4), southwest);
  assert.equal(first(23.4), northwest);
  const polar = camera(0, 65);
  polar.sunset_view = {heading: 2, fov: 45};
  assert.equal(planner([polar], seasonal(23.4))(date('12:00')).next.cam, polar);
});

test('polar day and polar night produce no fallback, even at a low solar angle', () => {
  for (const lat of [68, -68]) {
    const cam = camera(0, lat);
    cam.pose.fov = 360;
    const plan = planner([cam], t => ({...equinox(t), lat: 23.4}));
    assert.deepEqual(plan(date('22:00'), true), {now: [], next: null});
    assert.deepEqual(plan(date('12:00')), {now: [], next: null});
  }
});

test('generic tags, top-down views, indoor cameras and invalid poses do not qualify', () => {
  const no = [
    {...camera(), tags: ['sunset'], name: 'Sunset Boulevard'},
    {...camera(), tags: ['indoor', 'sunset-facing']},
    {...camera(), category: 'feeder'},
    {...camera(), pose: {...camera().pose, view: 'topdown'}},
    {...camera(), sunset_view: false},
    {...camera(), sunset_view: {heading: 90, fov: 45}},
    {...camera(), pose: {lat: null, lng: 0}},
    camera(0, 95)
  ];
  assert.deepEqual(planner(no)(date('18:00')), {now: [], next: null});
  const named = {name: 'Arillas beach at sunset, Corfu', tags: ['sunset'], pose: {lat: 0, lng: 0}};
  const calibrated = {...camera(), tags: [], sunset_view: {heading: 269, fov: 52}};
  assert.deepEqual(planner([named, calibrated])(date('18:00')).now.map(s => s.cam), [named, calibrated]);
});

test('rank by proximity, refresh eligibility and reuse solar calculations', () => {
  const closest = camera(1), previous = camera(1.5), future = camera(-30);
  let calls = 0;
  const plan = planner([previous, future, closest], t => { calls++; return equinox(t); });
  const when = date('18:00');
  const {now, next} = plan(when);
  assert.deepEqual(now.map(slot => slot.cam), [closest, previous]);
  assert.equal(next.cam, future);
  const cost = calls;
  const filtered = plan(when, false, (cam, at) => {
    if (cam === future) assert.equal(+at, next.startsAt);
    return cam === previous && +at === +when;
  });
  assert.deepEqual(filtered, {now: [now[1]], next: null});
  assert.deepEqual(plan(when, false, () => false), {now: [], next: null});
  assert.equal(calls, cost);
});
