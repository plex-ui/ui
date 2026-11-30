import { Animated, Easing } from "react-native"

/**
 * A spring of Compose's motion scheme in the terms of Animated.spring: Compose gives a damping ratio, React Native
 * the damping itself (the ratio times 2√stiffness, at a mass of 1).
 */
const spring = (ratio: number, stiffness: number) => ({ stiffness, damping: ratio * 2 * Math.sqrt(stiffness), mass: 1 })

/** Material 3 Expressive's motion scheme (Compose `ExpressiveMotionTokens`, what `MaterialExpressiveTheme` runs). */
export const materialMotion = {
  fastSpatial: spring(0.6, 800),
  defaultSpatial: spring(0.8, 380),
  fastEffects: spring(1, 3800),
  defaultEffects: spring(1, 1600),
}

export type MaterialSpring = (typeof materialMotion)[keyof typeof materialMotion]

/** Springs a value to `to`; with reduced motion it is there at once. */
export function springTo(value: Animated.Value, to: number, config: MaterialSpring, reducedMotion: boolean) {
  if (reducedMotion) {
    value.stopAnimation()
    value.setValue(to)
    return
  }
  Animated.spring(value, { toValue: to, ...config, useNativeDriver: false }).start()
}

/**
 * The curves Android's own motion is built from, named as in CSS where CSS has them. `accelerateDecelerate` is the
 * framework's default interpolator, (1 − cos πt) / 2; `decelerate` is its DecelerateInterpolator(1); `overshoot(t)` is its
 * OvershootInterpolator(t).
 */
export const curves = {
  ease: Easing.bezier(0.25, 0.1, 0.25, 1),
  easeIn: Easing.bezier(0.42, 0, 1, 1),
  easeOut: Easing.bezier(0, 0, 0.58, 1),
  easeInOut: Easing.bezier(0.42, 0, 0.58, 1),
  easeOutQuint: Easing.bezier(0.23, 1, 0.32, 1),
  easeOutBack: Easing.bezier(0.34, 1.56, 0.64, 1),
  easeInQuad: Easing.bezier(0.55, 0.085, 0.68, 0.53),
  easeOutQuad: Easing.bezier(0.25, 0.46, 0.45, 0.94),
  accelerateDecelerate: Easing.inOut(Easing.sin),
  decelerate: Easing.out(Easing.quad),
  accelerate: Easing.quad,
  overshoot: (tension: number) => Easing.out(Easing.back(tension)),
}

/** A spring with no bounce at `stiffness` (damping ratio 1, mass 1), in Animated.spring's terms. */
export const stiffSpring = (stiffness: number, ratio = 1) => ({ stiffness, damping: ratio * 2 * Math.sqrt(stiffness), mass: 1 })

/**
 * A critically damped spring of ω rad/s, as UIKit runs its keyboard and its sheets, as an easing over `duration` ms:
 * from rest, 1 − (1 + ωt)e^(−ωt), or already moving at `velocity` (of the whole way a second, as a push in a sheet
 * starts), 1 − (1 + (ω − velocity)t)e^(−ωt); scaled to land on 1 at the end, where it is within a fraction of a point.
 */
export function criticalSpringEasing(omega: number, duration: number, velocity = 0) {
  const at = (seconds: number) => 1 - (1 + (omega - velocity) * seconds) * Math.exp(-omega * seconds)
  const end = at(duration / 1000)
  return (x: number) => (x >= 1 ? 1 : at((x * duration) / 1000) / end)
}

/** A spring by its damping ratio ζ and its ω in rad/s, `delay` ms after its clock starts. */
export type Spring = { zeta: number; omega: number; delay?: number }

/** Where a spring of ζ and ω stands `t` seconds after leaving 0 for 1 from rest. */
export function springStep({ zeta, omega }: Spring, t: number) {
  if (t <= 0) return 0
  if (zeta >= 1) return 1 - (1 + omega * t) * Math.exp(-omega * t)
  const damped = omega * Math.sqrt(1 - zeta * zeta)
  return 1 - Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t))
}

/** How far a spring of ζ and ω has gone `t` seconds after a push of 1 per second from where it rests. */
export function springKick({ zeta, omega }: Spring, t: number) {
  if (t <= 0) return 0
  if (zeta >= 1) return t * Math.exp(-omega * t)
  const damped = omega * Math.sqrt(1 - zeta * zeta)
  return (Math.exp(-zeta * omega * t) * Math.sin(damped * t)) / damped
}

/**
 * A spring as an easing over `duration` ms of an even clock (0 to 1), after its delay: it may pass 1 and come back, as
 * the spring does, and lands on 1 at the end, where it is within a fraction of a point.
 */
export function springEasing(spring: Spring, duration: number) {
  const at = (x: number) => springStep(spring, (x * duration - (spring.delay ?? 0)) / 1000)
  const end = at(1)
  return (x: number) => (x >= 1 ? 1 : at(x) / end)
}

/**
 * The same spring's answer to a push of 1 per second, as an easing over `duration` ms: it leaves 0 and comes back to
 * it at the end. Times a speed (in points a second), it is how far the push carries a point.
 */
export function springKickEasing(spring: Spring, duration: number) {
  const at = (x: number) => springKick(spring, (x * duration - (spring.delay ?? 0)) / 1000)
  const end = at(1)
  return (x: number) => (x >= 1 ? 0 : at(x) - end * x)
}
