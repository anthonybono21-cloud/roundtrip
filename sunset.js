// All calculations use UTC. The camera's local date can differ from the
// viewer's, and both the approach and afterglow can cross midnight.
const RAD = Math.PI / 180;
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const HORIZON = -0.833; // Sun centre when the apparent upper limb disappears.
const STEP = 5 * MIN;

function viewFor(cam) {
  const {pose = {}, tags = [], sunset_view: view} = cam;
  const lat = pose.lat ?? cam.lat, lng = pose.lng ?? cam.lng;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (view === false || ['indoor', 'topdown'].includes(pose.view) ||
      ['indoor', 'feeder', 'aquarium'].includes(cam.category) ||
      tags.some(tag => ['indoor', 'indoors', 'feeder', 'underwater'].includes(tag))) return null;

  // A generic sunset tag can describe the time a thumbnail was captured.
  const named = tags.includes('sunset') && /\b(at sunset|sunset over|at golden hour)\b/i.test(cam.name);
  if (!view && !tags.includes('sunset-facing') && !named) return null;
  const heading = view?.heading ?? pose.heading;
  const fov = view?.fov ?? pose.fov ?? 60;
  const early = view?.early_minutes ?? 0;
  if ((heading != null && !Number.isFinite(heading)) || !Number.isFinite(fov) || fov <= 0 || fov > 360 ||
      !Number.isFinite(early) || early < 0 || early > 120) return null;
  return {cam, heading, fov, early: Math.round(early * MIN), lng,
          sinLat: Math.sin(lat * RAD), cosLat: Math.cos(lat * RAD)};
}

// Local up component of the vector to the Sun.
function up(v, sun) {
  return v.sinLat * sun.sinDec + v.cosLat * sun.cosDec * Math.cos((sun.lng - v.lng) * RAD);
}

function inView(v, sun) {
  const delta = (sun.lng - v.lng) * RAD;
  const east = sun.cosDec * Math.sin(delta);
  if (east >= 0) return false; // morning, or past local solar midnight
  if (v.heading == null) return true;
  const north = v.cosLat * sun.sinDec - v.sinLat * sun.cosDec * Math.cos(delta);
  const offset = Math.atan2(east, north) - v.heading * RAD;
  return Math.cos(offset) >= Math.cos(v.fov * RAD / 2);
}

// Find the first time a predicate flips, to within a second.
function boundary(a, b, atB) {
  while (b - a > 1000) {
    const t = Math.floor((a + b) / 2);
    if (atB(t)) b = t;
    else a = t;
  }
  return b;
}

export function createSunsetPlanner({cams, sunPosition}) {
  const views = cams.map(viewFor).filter(Boolean);
  let day, events;
  const positions = new Map();
  function solar(t) {
    if (!positions.has(t)) {
      const {lat, lng} = sunPosition(new Date(t));
      positions.set(t, {lng, sinDec: Math.sin(lat * RAD), cosDec: Math.cos(lat * RAD)});
    }
    return positions.get(t);
  }

  function scan() {
    // Include yesterday's afterglow and tomorrow's full rotation. Use an
    // actual descending crossing so polar day and polar night have no event.
    positions.clear();
    const hits = [];
    const horizon = Math.sin(HORIZON * RAD);
    for (const v of views) {
      const below = t => up(v, solar(t)) <= horizon;
      const start = day - 2 * HOUR;
      let wasBelow = below(start);
      for (let t = start + STEP; t <= day + 2 * DAY + 4 * HOUR; t += STEP) {
        const isBelow = below(t);
        if (!wasBelow && isBelow) {
          const at = boundary(t - STEP, t, below) - v.early;
          if (inView(v, solar(at)) && up(v, solar(at - MIN)) > up(v, solar(at + MIN))) {
            hits.push({v, at});
          }
        }
        wasBelow = isBelow;
      }
    }
    return hits;
  }

  function windowFor({v, at}, golden) {
    // An obstructed horizon advances the light window. Check the bearing
    // against the actual instant, even when the horizon is advanced.
    const high = Math.sin((golden ? 12 : 5) * RAD);
    const low = Math.sin((golden ? -4 : -2) * RAD);
    function visible(t) {
      const height = up(v, solar(t + v.early));
      return height <= high && height >= low && inView(v, solar(t)) &&
        up(v, solar(t - MIN)) > up(v, solar(t + MIN));
    }
    // Bound long, shallow Arctic sunsets and stop at either edge of the FOV.
    let start = at, end = at;
    while (at - start < 2 * HOUR && visible(start - STEP)) start -= STEP;
    while (end - at < 2 * HOUR && visible(end + STEP)) end += STEP;
    const startsAt = at - start >= 2 * HOUR ? start : boundary(start - STEP, start, visible);
    const endsAt = end - at >= 2 * HOUR ? end : boundary(end, end + STEP, t => !visible(t));
    return {cam: v.cam, at, startsAt, endsAt};
  }

  // Cache only geometry. A stream can fail or recover between two calls.
  function plan(date, golden = false, eligible = () => true) {
    const t = date.getTime();
    const midnight = Math.floor(t / DAY) * DAY;
    if (day !== midnight) {
      day = midnight;
      events = scan();
    }
    const key = golden ? 'golden' : 'strict';
    const now = [];
    let next = null;
    for (const event of events) {
      const slot = event[key] ??= windowFor(event, golden);
      if (slot.startsAt <= t && t < slot.endsAt) {
        if (eligible(slot.cam, date)) now.push({...slot});
      } else if (t < slot.startsAt && slot.startsAt <= t + DAY &&
                 (!next || slot.startsAt < next.startsAt) && eligible(slot.cam, new Date(slot.startsAt))) {
        next = {...slot};
      }
    }
    now.sort((a, b) => Math.abs(a.at - t) - Math.abs(b.at - t));
    return {now, next};
  }
  return {plan};
}
