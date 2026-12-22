import data from './motion.json';

const { frames, first, loop } = data as {
  frames: Record<string, number[]>;
  first: number[];
  loop: number[];
};

export function sampleMotion(key: string, t: number) {
  const sequence = frames[key];
  const n = sequence.length;
  const raw = 360 * Math.sin(t * .12) + 240 * Math.sin(t * .07)
    + 160 * Math.sin(t * .19) + 280 * Math.sin(t * .17 + .5)
    + 200 * Math.sin(t * .43 + 2.1) + 80 * Math.sin(t * 1.7 + .8);
  if (key === 'lumen') {
    const tick = Math.floor(t * 24);
    const index = tick < first.length ? first[tick] : loop[(tick - first.length) % loop.length];
    return { frame: sequence[index], angle: -raw, bob: Math.round(4 * Math.sin(2.5 * t)) };
  }
  const index = key === 'crystal'
    ? Math.floor((Math.abs(raw) % 90) / 90 * n)
    : Math.floor(t * 10) % n;
  return { frame: sequence[index], angle: 0, bob: 0 };
}
