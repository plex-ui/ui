import { describe, expect, it } from 'vitest';
import { wheelMomentum } from '../../packages/react-native/src/internal/wheelMomentum';

/** Each delta with its time (a frame's 16 ms apart unless given), read through one watch: which are the inertia. */
function readAll(deltas: (number | [number, number])[]) {
  const read = wheelMomentum();
  let time = 0;
  return deltas.map((entry) => {
    const [delta, at] = Array.isArray(entry) ? entry : [entry, time + 16];
    time = at;
    const gliding = read(delta, time);
    return gliding;
  });
}

describe('wheelMomentum', () => {
  it("takes a trackpad's torn pull for the fingers, never the inertia", () => {
    const block = [-39, -37, -9.5, -29.5, -30, -13.5, -24, -17];
    expect(readAll([...block, ...block, ...block]).some(Boolean)).toBe(false);
    // On a busy page, 50 ms apart
    const slow = [...block, ...block].map((delta, index): [number, number] => [delta, index * 50]);
    expect(readAll(slow).some(Boolean)).toBe(false);
  });

  it('tells the inertia by its smooth fall, down to its last points', () => {
    const tail = Array.from({ length: 60 }, (_, k) => 80 * 0.94 ** (k + 1)).filter((delta) => delta >= 0.5);
    const read = readAll([80, 80, 80, ...tail]);
    expect(read.slice(0, 4).some(Boolean)).toBe(false);
    expect(read.slice(5).every(Boolean)).toBe(true);
  });

  it('keeps the inertia across frames the browser skipped, its fall as much greater', () => {
    // 6% a frame, the fourth event five frames after the third
    const read = readAll([[100, 0], [94, 16], [88.36, 32], [64.85, 112], [60.96, 128], [57.3, 144]]);
    expect(read.slice(2)).toEqual([true, true, true, true]);
  });

  it("takes a wheel's notches, far apart and of any size, for swipes of their own", () => {
    expect(readAll([[48, 0], [32, 470]])).toEqual([false, false]);
  });
});
