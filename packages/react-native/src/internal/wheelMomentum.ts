/**
 * A browser tells no phase of a trackpad's scroll: the deltas of the fingers and those of the inertia the system goes
 * on with once they lift come alike, as wheel events. The inertia is told by its deltas: one way, at a steady pace
 * (under 100 ms apart: a frame's 16, or a busy page's later), each no larger than the one before (a point of rounding
 * aside) and falling smoothly (each at least 75% of the one before a frame's time later, as the system's decay of 90 to
 * 97% a frame, or 56% two frames or more later, the browser having skipped one: fingers tear, 37 then 9.5 or 30 then
 * 13.5, and the inertia never drops so), and fallen under 90% of the
 * run's largest. Fingers moving at an even pace, and a wheel's notches (far apart), are never taken for it; fingers
 * slowing down may be, as they are about to lift. Once told, it is the inertia while it keeps its way and keeps
 * falling, though a busy page hands its events on later (up to 300 ms apart): only a new touch, a delta growing or
 * turning back, or a pause, ends it. A scroll that took the fingers as lifted on a pause of their own (`settle`) takes
 * what follows the same way as their inertia, even after a busy page's longer pause (up to 600 ms), while it keeps
 * falling (or, under 90% of the run's largest, no larger): fingers going on at their pace, or growing, are a swipe.
 * A swipe of one event (`settle(true)`), a flick or a wheel's notch alike, waits up to 300 ms for its inertia: a notch
 * that comes later is a swipe of its own, whatever its size.
 */
const PACE = 100
const GLIDE_PACE = 300
const SETTLED_PACE = 600
const ROUNDING = 1
const FALLEN = 0.9
const STEADY = 0.75
const FRAME = 16

/**
 * A watch over a scroll's wheel events: each delta (along the scroll) and its time give whether it is inertia;
 * `settle()` says the fingers lifted, as a scroll decides on a pause.
 */
export function wheelMomentum() {
  let lastTime = -Infinity
  let lastSize = 0
  let lastWay = 0
  let peak = 0
  let falling = 0
  let gliding = false
  let settled = false
  let settledPace = SETTLED_PACE
  const read = (delta: number, time: number) => {
    const size = Math.abs(delta)
    const way = Math.sign(delta)
    const gap = time - lastTime
    const smooth = size >= lastSize * STEADY ** Math.min(2, Math.max(1, gap / FRAME)) || lastSize - size <= ROUNDING
    const keeps = smooth && (settled ? size < lastSize || (size <= lastSize + ROUNDING && size <= peak * FALLEN) : size <= lastSize + ROUNDING)
    if ((gap < PACE || (gliding && gap < (settled ? settledPace : GLIDE_PACE))) && way === lastWay && keeps) falling += 1
    else {
      // Another run: a new swipe, the fingers back on the pad, or a wheel
      peak = 0
      falling = 0
      gliding = false
      settled = false
    }
    peak = Math.max(peak, size)
    if (!gliding && falling >= 2 && size < lastSize && size <= peak * FALLEN) gliding = true
    lastTime = time
    lastSize = size
    lastWay = way
    return gliding
  }
  read.settle = (short = false) => {
    if (lastWay === 0) return
    gliding = true
    settled = true
    settledPace = short ? GLIDE_PACE : SETTLED_PACE
  }
  return read
}
