import { expect, test } from "vitest"
import { floatCorner, screenCorner } from "../../packages/react-native/src/internal/screenCorner"

/** Measured on iOS 27.2 through a UIKit sheet at its medium detent: the circle through the corner's 45° point. */
test.each([
  ["iPhone 17 Pro", 402, 874, 52.4],
  ["iPhone 16", 393, 852, 45.5],
  ["iPhone 16e", 390, 844, 37.6],
  ["iPhone SE", 375, 667, 18.8],
])("a floating sheet's bottom corners follow the screen's: %s", (_name, width, height, native) => {
  expect(Math.abs(floatCorner(screenCorner(width, height)) - native)).toBeLessThan(1)
  // Turned on its side the screen keeps its corners
  expect(screenCorner(height, width)).toBe(screenCorner(width, height))
})

test("a window that is no iPhone's whole screen keeps 44", () => {
  expect(screenCorner(1024, 1366)).toBeUndefined()
  expect(floatCorner(screenCorner(1024, 1366))).toBe(44)
})
