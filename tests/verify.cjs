'use strict';

// Run node tests/verify.cjs in the extracted folder. The tests use only the local solver and built-in Node.js modules.
const assert = require('node:assert/strict');
const {solve, places, points, options, groups, modes} = require('../src/planner.js');
const north = 20, south = 21;
const ids = Array.from({length: 20}, (_, i) => i);
const code = id => points[id].code;
const near = (a, b, message) => assert(Math.abs(a - b) < 1e-7, message + ' (' + a + ' / ' + b + ')');
const validMinute = t => Number.isInteger(t) && t >= 0 && t <= 1440;
const meals = {lunch: [690, 840, 75], dinner: [1050, 1200, 45]};
const base = {
  mode: 'basic', start: north, end: south, people: 2, budget: 120, from: 540, to: 1260,
  must: [], weights: [], walk: 1440
};
const advanced = {mode: 'advanced', weights: [25, 25, 25, 25], walk: 120};

// Check attraction codes, zones, opening hours, and tags. Neither port counts as an attraction.
assert.equal(places.length, 20);
assert.equal(points.length, 22);
// Check the original Chinese UI labels for Peninsula Port, Hengqin Port,
// and the four zones (Macau Peninsula, Taipa, Cotai, and Coloane).
assert.equal(points[north].title, '\u534a\u5c9b\u53e3\u5cb8');
assert.equal(points[south].title, '\u6a2a\u7434\u53e3\u5cb8');
assert.deepEqual(groups, ['\u6fb3\u95e8\u534a\u5c9b', '\u6c39\u4ed4', '\u586b\u6d77', '\u8def\u73af']);
assert.deepEqual(groups.map((_, i) => places.filter(p => p.zone === i).map(p => p.code).join('')),
  ['ABCDEFGHIJKL', 'MNO', 'PQR', 'ST']);
for (const [i, p] of places.entries()) {
  assert.equal(p.id, i);
  assert.equal(code(i), String.fromCharCode(65 + i));
  assert(validMinute(p.open) && validMinute(p.close) && p.dur > 0 && p.open + p.dur <= p.close, p.code);
  assert(p.tags.length > 0 && p.tags.every(k => [0, 1, 2, 3].includes(k)));
  assert.equal(new Set(p.tags).size, p.tags.length);
}
assert.equal(new Set(places.flatMap(p => p.tags)).size, 4);
assert(places.some(p => p.tags.length > 1));

// Check all 22 x 21 ordered pairs for groups of 1, 4, and 5. A fifth traveler requires a second taxi.
// Mode IDs in order: walking, bus, light rail, taxi, free shuttle.
assert.deepEqual(modes, ['\u6b65\u884c', '\u516c\u4ea4', '\u8f7b\u8f68', '\u6253\u8f66', '\u53d1\u8d22\u8f66']);
const usedModes = new Set(), shuttles = new Set();
let transfers = 0;
for (const a of points) for (const b of points) {
  if (a.id === b.id) continue;
  const solo = options(a.id, b.id, 1);
  assert(solo.length > 0);
  for (const n of [1, 4, 5]) {
    const edges = options(a.id, b.id, n);
    assert.equal(edges.length, solo.length);
    for (const edge of edges) {
      const {mode, cost, min, walk} = edge;
      const one = solo.find(o => o.mode === mode);
      assert(one && modes[mode]);
      assert(min > 0 && min % 5 === 0 && walk >= 0 && walk <= min);
      assert.equal(min, one.min);
      usedModes.add(mode);
      if (mode === 0) {
        assert(cost === 0 && min === walk && walk <= 30 && (a.zone === 0) === (b.zone === 0));
      } else if (mode === 1) {
        assert.equal(cost, 6 * n);
        if (edge.transfer) transfers++;
      } else if (mode === 2) {
        assert(a.rail && b.rail && [6, 8, 12].includes(one.cost));
        assert.equal(cost, one.cost * n);
      } else if (mode === 3) {
        assert(one.cost >= 21 && (one.cost - 21) % 2 === 0);
        assert.equal(cost, one.cost * Math.ceil(n / 4));
      } else {
        assert(cost === 0 && min >= 22);
        shuttles.add(a.id + '>' + b.id);
      }
    }
  }
}
assert.equal(usedModes.size, 5);
assert(transfers > 0);
assert.deepEqual(shuttles, new Set(['3>20','20>3','11>20','20>11','15>21','21>15','17>21','21>17']));

// Replay each event to check elapsed time, fares, walking, visits, meal breaks, and preference scores.
function replay(cfg, r) {
  let time = cfg.from, at = cfg.start, cost = 0, walk = 0, mask = 0, transferCount = 0;
  const seen = new Set(), mealLog = [];
  for (const e of r.events) {
    const info = JSON.stringify(e), dt = e.end - e.start;
    assert(['ride', 'visit', 'lunch', 'dinner', 'wait'].includes(e.kind), info);
    assert(points[e.at] && e.start === time && validMinute(e.end) && e.end <= cfg.to && dt > 0, info);
    if (e.kind === 'ride') {
      assert.equal(e.origin, at, info);
      assert(options(at, e.at, cfg.people).some(o =>
        o.mode === e.mode && o.cost === e.cost && o.walk === e.walk &&
        o.min === dt && Boolean(o.transfer) === e.transfer), info);
      at = e.at;
      cost += e.cost;
      walk += e.walk;
      if (e.transfer) transferCount++;
    } else {
      assert.equal(at, e.at, info);
      assert(e.cost === 0 && e.walk === 0, info);
      if (e.kind !== 'wait') {
        const p = places[at];
        assert(p && e.start >= p.open && e.end <= p.close, info);
        if (e.kind === 'visit') {
          assert(!seen.has(at) && dt === p.dur, info);
          seen.add(at);
          mask |= 1 << at;
        } else {
          const [lo, hi, duration] = meals[e.kind];
          assert(p.tags.includes(2) && e.start >= lo && e.end <= hi && dt === duration, info);
          mealLog.push(e.kind);
        }
      }
    }
    time = e.end;
  }
  assert.equal(at, cfg.end);
  assert.equal(time, r.arrive);
  assert.equal(transferCount, r.transfers);
  assert.equal(mask, r.mask);
  assert(seen.size > 0 && seen.size === r.count);
  assert(cost === r.cost && cost <= cfg.budget);
  assert.equal(walk, r.walk);
  const adv = cfg.mode === 'advanced';
  assert.deepEqual(mealLog, adv ? ['lunch', 'dinner'] : []);
  let affinity = 0;
  if (adv) {
    assert(walk <= cfg.walk);
    for (const id of cfg.must) assert(seen.has(id), 'Missing required attraction ' + code(id));
    const total = cfg.weights.reduce((a, b) => a + b, 0);
    for (const id of seen) {
      const tags = places[id].tags;
      affinity += total ? tags.reduce((s, k) => s + cfg.weights[k], 0) / (total * tags.length) : 0.25;
    }
  }
  near(r.affinity, affinity, 'Preference score mismatch');
  near(r.value, seen.size + 2 * affinity, 'Weighted value mismatch');
}

// For short Basic trips, enumerate feasible visit orders and transport options using the same travel data.
// This independent check uses neither the solver bounds nor its state table.
function brute(cfg) {
  const used = new Set();
  let maxCount = 0, cheapest = Infinity, maxFree = 0, bestRatio = 0;
  function go(loc, time, cost) {
    if (used.size) for (const back of options(loc, cfg.end, cfg.people)) {
      const fare = cost + back.cost;
      if (fare > cfg.budget || time + back.min > cfg.to) continue;
      if (used.size > maxCount) {
        maxCount = used.size;
        cheapest = fare;
      } else if (used.size === maxCount) cheapest = Math.min(cheapest, fare);
      if (fare === 0) maxFree = Math.max(maxFree, used.size);
      else bestRatio = Math.max(bestRatio, used.size / fare);
    }
    for (const p of places) {
      if (used.has(p.id) || time + p.dur > cfg.to) continue;
      for (const edge of options(loc, p.id, cfg.people)) {
        const done = Math.max(time + edge.min, p.open) + p.dur;
        if (cost + edge.cost > cfg.budget || done > p.close || done > cfg.to) continue;
        used.add(p.id);
        go(p.id, done, cost + edge.cost);
        used.delete(p.id);
      }
    }
  }
  go(cfg.start, cfg.from, 0);
  return {maxCount, cheapest, maxFree, bestRatio};
}

const rows = [];
const route = r => r.events.filter(e => e.kind === 'visit').map(e => code(e.at)).join('');
const describe = r => r ? route(r) + ' / ' + r.cost : '—';
function run(label, patch, expected = 'paid', exhaustive = false) {
  const cfg = {...base, ...patch};
  try {
    const result = solve(cfg);
    assert.equal(result.partial, false, 'Search limit reached. Optimality remains unverified. Retry when the system is less busy.');
    const {paid, free, most} = result;
    for (const key of ['paid', 'free', 'most']) {
      assert(Object.hasOwn(result, key));
      if (result[key]) replay(cfg, result[key]);
    }
    if (paid) assert(paid.cost > 0 && most && paid.count <= most.count);
    if (free) assert(free.cost === 0 && most && free.count <= most.count);
    if (most) assert(most.cost === 0 ? free : paid);
    if (most && most.cost > 0) assert(paid.value * most.cost + 1e-7 >= most.value * paid.cost);
    if (!cfg.budget) assert(!paid);
    if (expected === 'none') assert(!paid && !free && !most, 'Expected no feasible itinerary');
    else assert(result[expected], 'Missing expected itinerary type ' + expected);
    if (exhaustive) {
      const answer = brute(cfg);
      assert.equal(most?.count ?? 0, answer.maxCount);
      assert.equal(most?.cost ?? Infinity, answer.cheapest);
      assert.equal(free?.count ?? 0, answer.maxFree);
      near(paid ? paid.count / paid.cost : 0, answer.bestRatio, 'Best N/C differs from the exhaustive result');
    }
    rows.push({Scenario: label, 'Best paid': describe(paid), 'Free route': describe(free), 'Most attractions': describe(most)});
    return result;
  } catch (error) {
    console.error('Failed', label, cfg);
    throw error;
  }
}

const short = {from: 600, to: 690};
const brief = run('90 min, Peninsula Port round trip', {...short, end: north}, 'paid', true);
run('90 min, Peninsula Port to Hengqin Port', short, 'paid', true);
run('90 min, Hengqin Port to Peninsula Port', {...short, start: south, end: north}, 'paid', true);
run('90 min, Hengqin Port round trip', {...short, start: south}, 'paid', true);
run('240 min, Peninsula Port to Hengqin Port', {from: 600, to: 840}, 'paid', true);

// Basic results must stay unchanged even if all attractions are required, only one tag is preferred, and walking is capped at zero.
const noise = {must: ids, weights: [0, 0, 0, 100], walk: 0};
assert.deepEqual(run('Basic ignores Advanced inputs, 90 min', {...short, end: north, ...noise}), brief);
const basic = run('Basic defaults', {});
assert.deepEqual(run('Basic ignores Advanced inputs, full day', noise), basic);
assert.deepEqual([basic.paid.count, basic.paid.cost, basic.paid.arrive], [8, 12, 1200]);
const demo = run('Advanced defaults', {...advanced, must: [0, 16], weights: [80, 40, 60, 70]});
assert.deepEqual([demo.paid.count, demo.paid.cost, demo.paid.arrive], [7, 12, 1260]);
near(demo.paid.value / demo.paid.cost, 0.920, 'Unexpected weighted ratio for Advanced defaults');
run('Solo, Hengqin Port to Peninsula Port', {start: south, end: north, people: 1, to: 915});
run('Zero budget, Peninsula Port round trip', {end: north, budget: 0, to: 900}, 'free');
run('Free Hengqin Port round trip with meals', {...advanced, start: south, budget: 0, walk: 240}, 'free');
run('Reverse trip requiring A and T', {...advanced, start: south, end: north, must: [0, 19], walk: 180});
run('50 travelers with meals', {...advanced, people: 50, must: [3, 12, 17], budget: 3000, walk: 180});
run('Too little time for all 20 required stops', {...advanced, must: ids, from: 690, to: 1125, budget: 9999}, 'none');
run('Dinner window unavailable', {...advanced, to: 1020}, 'none');
run('Only 5 minutes available', {to: 545}, 'none');
run('Zero budget between ports', {budget: 0}, 'none');
const culture = run('Culture preference', {...advanced, must: [0, 14], weights: [100, 0, 0, 0]});
const fun = run('Entertainment preference', {...advanced, must: [0, 14], weights: [0, 0, 0, 100]});
assert.notEqual(culture.paid.mask, fun.paid.mask, 'The two preference profiles should select different attractions in this case');
console.log('Each route lists attraction codes in order, followed by the group fare in MOP. A dash means no route in that category.');
console.table(rows);
console.log('Attraction and transport checks passed. ' + rows.length + ' itinerary tests passed. The first 5 also matched independent exhaustive searches.');
