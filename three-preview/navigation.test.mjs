// Run with Node 26: node --test navigation.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createNavigation, footprint } from './navigation.ts';

const box = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ });
const origin = { x: 0, z: 0 };
function safeRoute(nav, start, route) {
  assert.ok(route.length);
  for (const p of route) { assert.ok(nav.segment(start, p)); start = p; }
  return start;
}
test('footprints enclose all projected transformed vertices', () => {
  assert.deepEqual(footprint([{ x: -2, z: 3 }, { x: 4, z: -5 }, { x: 1, z: 2 }]), box(-2, 4, -5, 3));
});
test('swept movement cannot tunnel and keyboard slides along a wall', () => {
  const nav = createNavigation([box(2, 2.02, -5, 5)], 8);
  assert.equal(nav.segment(origin, { x: 6, z: 0 }), false);
  const stopped = nav.move(origin, { x: 6, z: 0 });
  assert.ok(stopped.x < 1.62 && nav.clear(stopped));
  const slid = nav.move({ x: 1.6, z: 0 }, { x: 2, z: 2 });
  assert.ok(slid.x < 1.62 && slid.z > 1.9 && nav.clear(slid));
  assert.ok(Math.hypot(...Object.values(nav.move(origin, { x: -20, z: 0 }))) <= 8);
});
test('routes go around rocks with collision-checked smoothing', () => {
  const nav = createNavigation([box(2, 3, -2, 2)], 8);
  const goal = { x: 5, z: 0 }, route = nav.route(origin, goal);
  assert.ok(route.length > 1);
  assert.deepEqual(safeRoute(nav, origin, route), goal);
  assert.deepEqual(nav.route(origin, { x: -1, z: 0 }), [{ x: -1, z: 0 }]);
});
test('blocked, outside, and disconnected clicks end on reachable ground', () => {
  const nav = createNavigation([box(2, 3, -8, 8)], 8);
  for (const goal of [{ x: 2.5, z: 0 }, { x: 5, z: 0 }, { x: 30, z: 0 }]) {
    const end = safeRoute(nav, origin, nav.route(origin, goal));
    assert.ok(nav.clear(end) && end.x < 1.62);
    const best = Math.min(...nav.reachable.map(p => Math.hypot(p.x - goal.x, p.z - goal.z)));
    assert.ok(Math.abs(Math.hypot(end.x - goal.x, end.z - goal.z) - best) < 1e-8);
  }
});
test('diagonal gaps cannot connect through blocked corners', () => {
  const nav = createNavigation([box(.2, 1.8, -2, .2), box(-2, .2, .2, 1.8)], 4, .4, .05);
  const goal = { x: 1, z: 1 }, route = nav.route(origin, goal);
  assert.ok(route.length > 1);
  assert.deepEqual(safeRoute(nav, origin, route), goal);
});
test('diagonal corner goal remains disconnected when neither wall can be bypassed', () => {
  const nav = createNavigation([box(.2, 1.8, -2, .2), box(-2, .2, .2, 1.8)], 3, .4, .05);
  const goal = { x: 1, z: 1 };
  assert.ok(nav.clear(goal));
  const end = safeRoute(nav, origin, nav.route(origin, goal));
  assert.notDeepEqual(end, goal);
  assert.equal(nav.segment(end, goal), false);
  const best = Math.min(...nav.reachable.map(p => Math.hypot(p.x - goal.x, p.z - goal.z)));
  assert.ok(Math.abs(Math.hypot(end.x - goal.x, end.z - goal.z) - best) < 1e-8);
});
test('all ten placements are connected, spaced, extra-clear, and deterministic', () => {
  const nav = createNavigation([box(2, 4, -2, 2), box(-4, -2, 2, 4)], 12);
  const originals = Array.from({ length: 10 }, (_, i) => ({
    x: Math.cos(i / 10 * Math.PI * 2) * 6, z: Math.sin(i / 10 * Math.PI * 2) * 6,
  }));
  const placed = nav.place(originals);
  assert.equal(placed.length, 10);
  assert.deepEqual(placed, nav.place(originals));
  placed.forEach((p, i) => {
    assert.ok(nav.clear(p, .35));
    assert.deepEqual(safeRoute(nav, origin, nav.route(origin, p)), p);
    for (const q of placed.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 1.5);
    assert.ok(Math.hypot(p.x - originals[i].x, p.z - originals[i].z) < 2);
  });
});
