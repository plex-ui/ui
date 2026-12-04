import { defineConfig } from "vitest/config"

// React-vs-Vue DOM parity tests (`npm run test:parity`). React renders from
// packages/ui/src and Vue from packages/vue/src; both import the same CSS
// modules from @plexui/styles, kept unscoped so snapshots read "Button".
export default defineConfig({
  css: {
    // Skip the docs app's Tailwind PostCSS config: the CSS is already compiled
    postcss: { plugins: [] },
  },
  oxc: {
    jsx: { runtime: "automatic", importSource: "react" },
  },
  test: {
    environment: "jsdom",
    // A test that drives a demo through role queries takes seconds in jsdom, which computes the style of what each query
    // reads; on a shared CI runner many ran close to the default 5s, and one past it failed a release
    testTimeout: 15_000,
    include: ["tests/parity/**/*.test.{ts,tsx}", "tests/tokens/**/*.test.ts"],
    setupFiles: ["tests/parity/setup.ts"],
    css: {
      include: [/\.module\.css$/],
      modules: { classNameStrategy: "non-scoped" },
    },
  },
})
