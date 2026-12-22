export type Point = { x: number; z: number };
export type Footprint = { minX: number; maxX: number; minZ: number; maxZ: number };

// World-space projected vertex bounds deliberately overestimate irregular rocks.
export function footprint(vertices: readonly Point[]): Footprint {
  return {
    minX: Math.min(...vertices.map(p => p.x)), maxX: Math.max(...vertices.map(p => p.x)),
    minZ: Math.min(...vertices.map(p => p.z)), maxZ: Math.max(...vertices.map(p => p.z)),
  };
}
const distance2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;

export function createNavigation(rocks: readonly Footprint[], radius = 21, spacing = .4, clearance = .38) {
  function clear(p: Point, extra = 0) {
    const c = clearance + extra;
    return Math.hypot(p.x, p.z) <= radius && !rocks.some(b =>
      p.x >= b.minX - c && p.x <= b.maxX + c && p.z >= b.minZ - c && p.z <= b.maxZ + c);
  }
  // Exact swept-point/slab test against expanded footprints, not endpoint sampling.
  function segment(a: Point, b: Point, extra = 0) {
    if (!clear(a, extra) || !clear(b, extra)) return false;
    const c = clearance + extra;
    const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
    const minZ = Math.min(a.z, b.z), maxZ = Math.max(a.z, b.z);
    return !rocks.some(box => {
      const left = box.minX - c, right = box.maxX + c;
      const bottom = box.minZ - c, top = box.maxZ + c;
      if (maxX < left || minX > right || maxZ < bottom || minZ > top) return false;
      let lo = 0, hi = 1;
      for (const [start, delta, min, max] of [
        [a.x, b.x - a.x, left, right],
        [a.z, b.z - a.z, bottom, top],
      ]) {
        if (Math.abs(delta) < 1e-12) { if (start < min || start > max) return false; }
        else {
          const t1 = (min - start) / delta, t2 = (max - start) / delta;
          lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
          if (lo > hi) return false;
        }
      }
      return true;
    });
  }
  const nodes: Point[] = [], links: number[][] = [], grid = new Map<string, number>();
  const extent = Math.floor(radius / spacing);
  for (let x = -extent; x <= extent; x++) for (let z = -extent; z <= extent; z++) {
    const p = { x: x * spacing, z: z * spacing };
    if (clear(p)) { grid.set(`${x},${z}`, nodes.length); nodes.push(p); links.push([]); }
  }
  for (const [key, i] of grid) {
    const [x, z] = key.split(',').map(Number);
    for (let dx = 0; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && dz <= 0) continue;
      const j = grid.get(`${x + dx},${z + dz}`);
      if (j === undefined) continue;
      if (dx && dz) {
        const a = grid.get(`${x + dx},${z}`), b = grid.get(`${x},${z + dz}`);
        if (a === undefined || b === undefined ||
          !segment(nodes[i], nodes[a]) || !segment(nodes[i], nodes[b]) ||
          !segment(nodes[a], nodes[j]) || !segment(nodes[b], nodes[j])) continue;
      }
      if (segment(nodes[i], nodes[j])) { links[i].push(j); links[j].push(i); }
    }
  }
  const spawn = grid.get('0,0');
  if (spawn === undefined) throw new Error('Spawn is obstructed');
  const connected = new Set([spawn]), flood = [spawn];
  for (let k = 0; k < flood.length; k++) for (const j of links[flood[k]]) {
    if (!connected.has(j)) { connected.add(j); flood.push(j); }
  }
  const reachable = flood.map(i => nodes[i]);
  function nearest(p: Point, visibleFrom?: Point) {
    let best = -1, score = Infinity;
    for (const i of flood) {
      const d = distance2(p, nodes[i]);
      if (d < score && (!visibleFrom || segment(visibleFrom, nodes[i]))) { best = i; score = d; }
    }
    return best;
  }
  function route(from: Point, requested: Point): Point[] {
    if (segment(from, requested)) return [{ ...requested }];
    const start = nearest(from, from);
    // A blocked or disconnected click resolves to the closest spawn-connected cell.
    const end = nearest(requested);
    if (start < 0 || end < 0) return [];
    const parents = new Int32Array(nodes.length).fill(-1), queue = [start];
    parents[start] = start;
    for (let k = 0; k < queue.length && parents[end] < 0; k++) for (const j of links[queue[k]]) {
      if (parents[j] < 0) { parents[j] = queue[k]; queue.push(j); }
    }
    if (parents[end] < 0) return [];
    const path = [nodes[end]];
    for (let i = end; i !== start;) { i = parents[i]; path.push(nodes[i]); }
    path.reverse();
    if (segment(nodes[end], requested)) path.push({ ...requested });
    const smooth: Point[] = [];
    let anchor = from, index = 0;
    while (index < path.length) {
      let next = path.length - 1;
      while (next > index && !segment(anchor, path[next])) next--;
      if (!segment(anchor, path[next])) return [];
      anchor = path[next]; smooth.push({ ...anchor }); index = next + 1;
    }
    return smooth;
  }
  function move(from: Point, delta: Point): Point {
    let p = { ...from };
    const steps = Math.max(1, Math.ceil(Math.hypot(delta.x, delta.z) / .12));
    const dx = delta.x / steps, dz = delta.z / steps;
    for (let i = 0; i < steps; i++) {
      const next = { x: p.x + dx, z: p.z + dz };
      if (segment(p, next)) p = next;
      else {
        for (const d of Math.abs(dx) >= Math.abs(dz) ? [{ x: dx, z: 0 }, { x: 0, z: dz }] : [{ x: 0, z: dz }, { x: dx, z: 0 }]) {
          const slide = { x: p.x + d.x, z: p.z + d.z };
          if (segment(p, slide)) p = slide;
        }
      }
    }
    return p;
  }
  function place(originals: readonly Point[], extra = .35, separation = 1.5): Point[] {
    const placed: Point[] = [];
    for (const original of originals) {
      let best: Point | undefined, score = Infinity;
      for (const p of reachable) {
        const d = distance2(p, original);
        if (d < score && clear(p, extra) && placed.every(q => distance2(p, q) >= separation ** 2)) {
          best = p; score = d;
        }
      }
      if (!best) throw new Error('Not enough clear connected ground for lumens');
      placed.push({ ...best });
    }
    return placed;
  }
  return { clear, segment, route, move, place, reachable };
}
