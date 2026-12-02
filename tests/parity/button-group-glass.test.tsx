import { readFileSync } from "node:fs"
import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, test } from "vitest"
import { h } from "vue"
import { Button as RButton, ButtonLink as RButtonLink } from "../../packages/ui/src/components/Button"
import { ButtonGroup as RButtonGroup } from "../../packages/ui/src/components/ButtonGroup"
import { Input as RInput } from "../../packages/ui/src/components/Input"
import { Toolbar as RToolbar } from "../../packages/ui/src/components/Toolbar"
import { Button, ButtonLink } from "../../packages/vue/src/components/Button"
import { ButtonGroup, ButtonGroupSeparator } from "../../packages/vue/src/components/ButtonGroup"
import { Input } from "../../packages/vue/src/components/Input"
import { Toolbar, ToolbarLeading, ToolbarTrailing } from "../../packages/vue/src/components/Toolbar"
import { flushVue, mountVue } from "./harness"

// A glass ButtonGroup on a phone is one capsule of bar buttons, as Notes holds its symbols (IMG_5734, 5736): in a
// row as iOS 27.2 groups a bar's symbols (plan 178 blocks 15 and 16), as a column the iOS 27 kit's Button Group
// (Toolbars 507:25993, _Buttons - 48pt). A group in a
// Toolbar is one by itself; `mobileMaterial="glass"` asks for it elsewhere; "flat" keeps the joined look; a group
// in the content stays joined. A field among glass buttons comes apart, each a glass shape of its own, as the
// composer of Messages (40pt, 12 apart) and the bottom bar of Contacts (the bar's 48pt, 12 apart) draw them.

const read = (path: string) => readFileSync(`${process.cwd()}/packages/styles/src/${path}`, "utf8")
const css = read("components/ButtonGroup/ButtonGroup.module.css")
const phone = css.slice(css.indexOf("@media (max-width: 767.98px)"))

/** The selector of the first rule in the phone block whose body starts with `marker`. */
const selectorBefore = (marker: string) => {
  const at = phone.indexOf(marker)
  expect(at).toBeGreaterThan(-1)
  const open = phone.lastIndexOf("{", at)
  const start = Math.max(phone.lastIndexOf("}", open), phone.lastIndexOf("*/", open) + 1)
  return phone.slice(start + 1, open).trim()
}

const CONTEXT = selectorBefore("--button-group-joined-radius: var(--radius-full);")
const CAPSULE = selectorBefore("gap: var(--button-group-glass-gap);")
const FIELD = selectorBefore("gap: var(--button-group-glass-field-gap);")
const FLOATING = selectorBefore("--button-group-glass-item-size: var(--button-group-glass-field-size);")

afterEach(() => cleanup())

describe("ButtonGroup glass on a phone", () => {
  test("the joined edges read variables, unset on every group, with the desktop values as fallbacks", () => {
    const base = css.slice(0, css.indexOf("@media"))
    expect(base).toMatch(/--button-group-joined-radius: initial;/)
    expect(base).toMatch(/--button-group-joined-overlap: initial;/)
    expect(base).toMatch(/--button-group-joined-clip: initial;/)
    expect(base).not.toMatch(/radius: 0;/)
    expect(base.match(/radius: var\(--button-group-joined-radius, 0\);/g)).toHaveLength(16)
    expect(base).toMatch(/margin-inline-start: var\(--button-group-joined-overlap, -1px\);/)
    expect(base).toMatch(/margin-block-start: var\(--button-group-joined-overlap, -1px\);/)
    expect(base).toMatch(/clip-path: var\(--button-group-joined-clip, inset\(0 0 0 1px\)\);/)
    expect(base).toMatch(/clip-path: var\(--button-group-joined-clip, inset\(1px 0 0 0\)\);/)
  })

  test("the capsule takes the kit's sizes and clears its buttons", () => {
    expect(phone).toMatch(/padding: 0 var\(--button-group-glass-padding\);/)
    expect(phone).toMatch(/background-color: var\(--mobile-glass-background\);/)
    expect(phone).toMatch(/backdrop-filter: var\(--mobile-glass-backdrop-filter\) var\(--glass-refraction-gate, var\(--glass-refraction,\)\);/)
    expect(phone).toMatch(/& > \[data-slot="button-group-separator"\] \{\s*display: none;/)
    expect(phone).toMatch(/--button-size: var\(--button-group-glass-item-size\);/)
    // Every item rule takes a disabled ButtonLink, a span with the link role, too
    expect(phone.match(/& > :where\(button, a, \[role="link"\]\)/g)).toHaveLength(16)
    // A column's buttons fill their share of the capsule, so a pressed one is as round as its end: 1 + 54 + 54 + 1
    expect(phone).toMatch(/gap: 0;\s*padding: calc\(var\(--button-group-glass-vertical-padding\) - var\(--button-group-glass-vertical-gap\) \/ 2\) 0;\s*& > :where\(button, a, \[role="link"\]\):where\(\[data-variant\]\) \{\s*height: calc\(var\(--button-group-glass-vertical-item-size\) \+ var\(--button-group-glass-vertical-gap\)\);/)
    expect(phone).not.toMatch(/:where\(button, a\)/)
    expect(phone).toMatch(/--button-mobile-material-background: transparent;/)
    expect(phone).toMatch(/--button-border-color: transparent;/)
    expect(phone).toMatch(/--button-text-color: var\(--color-text\);/)
    expect(phone).toMatch(/\[data-toolbar\] \.Root \{\s*--button-group-glass-item-size: var\(--toolbar-item-size\);\s*--button-group-glass-gap: var\(--toolbar-group-gap\);\s*--button-group-glass-padding: var\(--toolbar-group-padding\);\s*--button-group-glass-nested-gap: var\(--toolbar-item-gap\);/)
    expect(phone).toMatch(/\[data-toolbar\]\[data-placement="bottom"\] \.Root \{\s*--button-group-glass-label-gutter: var\(--toolbar-bottom-label-gutter\);/)
    // The label's weight on the button itself, past touch.css's semibold: medium, a solid one semibold, as Toolbar.Group
    expect(phone).toMatch(/--button-font-weight: var\(--toolbar-label-font-weight\);\s*\/\*[^*]*\*\/\s*font-weight: var\(--toolbar-label-font-weight\);/)
    expect(phone).toMatch(/& > :where\(button, a, \[role="link"\]\):where\(\[data-variant\]\)\[data-variant="solid"\] \{\s*font-weight: var\(--toolbar-label-prominent-font-weight\);/)
  })

  test("the tokens are the capsules: 154 x 44 on top and 164 x 48 at the bottom (iOS 27.2), 48 x 164 as a column (the kit)", () => {
    const tokens = read("styles/variables-components.css")
    expect(tokens).toMatch(/--button-group-glass-item-size: var\(--toolbar-top-item-size\);/)
    expect(tokens).toMatch(/--button-group-glass-gap: var\(--toolbar-group-gap\);/)
    expect(tokens).toMatch(/--button-group-glass-padding: var\(--toolbar-group-padding\);/)
    expect(tokens).toMatch(/--button-group-glass-vertical-item-size: var\(--toolbar-bottom-item-size\);/)
    expect(tokens).toMatch(/--button-group-glass-vertical-gap: 6px;/)
    expect(tokens).toMatch(/--button-group-glass-vertical-padding: 4px;/)
    // iOS 27.2: 1 + 3 x 44 + 2 x 10 + 1 = 154 on top, 2 + 3 x 48 + 2 x 8 + 2 = 164 at the bottom; the kit's column 4 + 3 x 48 + 2 x 6 + 4
    expect(tokens).toMatch(/--toolbar-top-item-size: 44px;/)
    expect(tokens).toMatch(/--toolbar-group-gap: 10px;\s*--toolbar-group-padding: 1px;\s*\/\*[^*]*\*\/\s*--toolbar-bottom-group-gap: 8px;\s*--toolbar-bottom-group-padding: 2px;/)
    // The bottom bar sets its group sizes on the bar, so a ButtonGroup in it inherits them as a Toolbar.Group does
    const toolbar = read("components/Toolbar/Toolbar.module.css")
    expect(toolbar).toMatch(/\.Toolbar\[data-placement="bottom"\] \{\s*--toolbar-group-gap: var\(--toolbar-bottom-group-gap\);/)
    expect(toolbar).not.toMatch(/\.Toolbar\[data-placement="bottom"\] \.Group \{/)
  })

  test("a field among glass buttons comes apart: 40 x 40, 12 apart, the text 16 in, floating; the bar's own in a bar", () => {
    const tokens = read("styles/variables-components.css")
    expect(tokens).toMatch(/--button-group-glass-field-size: 40px;\s*--button-group-glass-field-gap: 12px;\s*--button-group-glass-field-gutter: 16px;/)
    expect(phone).toMatch(/:is\(\[data-toolbar\], \[data-toolbar-row\]\) \.Root \{\s*--button-group-glass-field-gap: var\(--toolbar-item-gap, var\(--toolbar-top-item-gap\)\);/)
    // An invalid field or select keeps its error line over the glass; a ghost select shows its glass at rest
    expect(phone).toMatch(/&\[data-invalid\] \{\s*box-shadow: 0 0 0 1px var\(--input-border-color-invalid\) inset, var\(--mobile-glass-shadow\);/)
    expect(phone).toMatch(/&\[data-invalid\]::before \{\s*box-shadow: 0 0 0 1px var\(--input-border-color-invalid\) inset, var\(--mobile-glass-shadow\);/)
    expect(phone).toMatch(/box-shadow: var\(--mobile-glass-shadow\);\s*opacity: 1;/)
    // The field is the glass capsule of a bar's search field; its button keeps a 44px target without growing it
    expect(phone).toMatch(/--input-size: var\(--button-group-glass-item-size\);/)
    expect(phone).toMatch(/--input-gutter: var\(--button-group-glass-field-gutter\);/)
    expect(phone).toMatch(/& > button \{\s*margin-block: calc\(\(var\(--input-size\) - var\(--input-adornment-hit-size, 44px\)\) \/ 2\);/)
    // A select is the glass capsule of a bar's pull-down button
    expect(phone).toMatch(/--select-control-size: var\(--button-group-glass-item-size\);/)
    // A field group is no capsule and joins nothing
    expect(FIELD).not.toBe(CAPSULE)
    expect(CONTEXT).toMatch(/:not\(:has\(/)
  })

  const expectations = (root: ParentNode) => {
    const group = (label: string) => root.querySelector<HTMLElement>(`[aria-label="${label}"]`)!
    // In a bar: a capsule; a row of groups is a glass context but not a capsule
    expect(group("Note actions").matches(CAPSULE)).toBe(true)
    expect(group("Row").matches(CONTEXT)).toBe(true)
    expect(group("Row").matches(CAPSULE)).toBe(false)
    expect(group("Back").matches(CAPSULE)).toBe(true)
    // Flat keeps the joined group in a bar; a field among glass buttons comes apart, in a bar at the bar's sizes
    expect(group("Flat").matches(CONTEXT)).toBe(false)
    expect(group("Search").matches(CONTEXT)).toBe(false)
    expect(group("Search").matches(CAPSULE)).toBe(false)
    expect(group("Search").matches(FIELD)).toBe(true)
    expect(group("Search").matches(FLOATING)).toBe(false)
    // Floating, the composer: the outer group and the field's group come apart, the plus's group is a circle
    expect(group("Composer").matches(FIELD)).toBe(true)
    expect(group("Composer").matches(FLOATING)).toBe(true)
    expect(group("Composer field").matches(FIELD)).toBe(true)
    expect(group("Composer plus").matches(CAPSULE)).toBe(true)
    expect(group("Composer plus").matches(FIELD)).toBe(false)
    // A field group never takes the plain glass context or the capsule, nested or not
    for (const label of ["Composer", "Composer field"]) {
      expect(group(label).matches(CONTEXT)).toBe(false)
      expect(group(label).matches(CAPSULE)).toBe(false)
    }
    // A field in the content stays joined, and so does an InputGroup, which frames its own addons
    expect(group("Content field").matches(FIELD)).toBe(false)
    expect(group("Content field").matches(CONTEXT)).toBe(false)
    expect(group("Input group").matches(FIELD)).toBe(false)
    expect(group("Input group").matches(CONTEXT)).toBe(false)
    expect(group("Input group").matches(CAPSULE)).toBe(false)
    // A bare <input> has no field of its own, and an InputGroup beside an Input keeps the whole group joined
    for (const label of ["Raw input", "Mixed"]) {
      expect(group(label).matches(FIELD)).toBe(false)
      expect(group(label).matches(FLOATING)).toBe(false)
      expect(group(label).matches(CONTEXT)).toBe(false)
      expect(group(label).matches(CAPSULE)).toBe(false)
    }
    // In the content only on request
    expect(group("Content").matches(CONTEXT)).toBe(false)
    expect(group("Zoom").matches(CAPSULE)).toBe(true)
    // A disabled link in a capsule is one of its buttons
    const link = group("Links").querySelector<HTMLElement>('[role="link"]')!
    expect(link.tagName).toBe("SPAN")
    // The glass rules ask for a button of the kit too, one with a variant (ButtonGroup.module.css)
    expect(link.matches(`${CAPSULE} > :where(button, a, [role="link"]):where([data-variant])`)).toBe(true)
  }

  test("React: which groups are capsules", () => {
    const { container } = render(
      <div>
        <RToolbar>
          <RToolbar.Leading>
            <RButtonGroup aria-label="Row">
              <RButtonGroup aria-label="Back"><RButton uniform aria-label="Back">B</RButton></RButtonGroup>
              <RButtonGroup aria-label="Note actions">
                <RButton uniform aria-label="Pin">P</RButton>
                <RButtonGroup.Separator />
                <RButton uniform aria-label="Tag">T</RButton>
              </RButtonGroup>
            </RButtonGroup>
          </RToolbar.Leading>
          <RToolbar.Trailing>
            <RButtonGroup aria-label="Flat" mobileMaterial="flat"><RButton>A</RButton><RButton>B</RButton></RButtonGroup>
            <RButtonGroup aria-label="Search"><RInput aria-label="Query" /><RButton>Go</RButton></RButtonGroup>
          </RToolbar.Trailing>
        </RToolbar>
        <RButtonGroup aria-label="Content"><RButton>1</RButton><RButton>2</RButton></RButtonGroup>
        <RButtonGroup aria-label="Zoom" orientation="vertical" mobileMaterial="glass"><RButton>+</RButton><RButton>-</RButton></RButtonGroup>
        <RButtonGroup aria-label="Links" mobileMaterial="glass">
          <RButtonLink href="/a" variant="soft" color="secondary">Open</RButtonLink>
          <RButtonLink href="/b" variant="soft" color="secondary" disabled>Share</RButtonLink>
        </RButtonGroup>
        <RButtonGroup aria-label="Composer" mobileMaterial="glass">
          <RButtonGroup aria-label="Composer plus"><RButton uniform aria-label="Add">+</RButton></RButtonGroup>
          <RButtonGroup aria-label="Composer field"><RInput pill aria-label="Message" /></RButtonGroup>
        </RButtonGroup>
        <RButtonGroup aria-label="Content field"><RInput aria-label="Docs" /><RButton>Go</RButton></RButtonGroup>
        <RButtonGroup aria-label="Input group" mobileMaterial="glass"><div data-slot="input-group" /><RButton>Go</RButton></RButtonGroup>
        <RButtonGroup aria-label="Raw input" mobileMaterial="glass"><input aria-label="Raw" /><RButton>Go</RButton></RButtonGroup>
        <RButtonGroup aria-label="Mixed" mobileMaterial="glass"><RInput aria-label="Amount" /><div data-slot="input-group" /><RButton>Go</RButton></RButtonGroup>
      </div>,
    )
    expect(container.querySelector('[aria-label="Zoom"]')!.getAttribute("data-mobile-material")).toBe("glass")
    expectations(container)
  })

  test("Vue: which groups are capsules", async () => {
    const mounted = mountVue(() =>
        h("div", [
          h(Toolbar, null, () => [
            h(ToolbarLeading, null, () =>
              h(ButtonGroup, { "aria-label": "Row" }, () => [
                h(ButtonGroup, { "aria-label": "Back" }, () => h(Button, { uniform: true, "aria-label": "Back" }, () => "B")),
                h(ButtonGroup, { "aria-label": "Note actions" }, () => [
                  h(Button, { uniform: true, "aria-label": "Pin" }, () => "P"),
                  h(ButtonGroupSeparator),
                  h(Button, { uniform: true, "aria-label": "Tag" }, () => "T"),
                ]),
              ]),
            ),
            h(ToolbarTrailing, null, () => [
              h(ButtonGroup, { "aria-label": "Flat", mobileMaterial: "flat" }, () => [h(Button, null, () => "A"), h(Button, null, () => "B")]),
              h(ButtonGroup, { "aria-label": "Search" }, () => [h(Input, { "aria-label": "Query" }), h(Button, null, () => "Go")]),
            ]),
          ]),
          h(ButtonGroup, { "aria-label": "Content" }, () => [h(Button, null, () => "1"), h(Button, null, () => "2")]),
          h(ButtonGroup, { "aria-label": "Zoom", orientation: "vertical", mobileMaterial: "glass" }, () => [h(Button, null, () => "+"), h(Button, null, () => "-")]),
          h(ButtonGroup, { "aria-label": "Links", mobileMaterial: "glass" }, () => [
            h(ButtonLink, { href: "/a", variant: "soft", color: "secondary" }, () => "Open"),
            h(ButtonLink, { href: "/b", variant: "soft", color: "secondary", disabled: true }, () => "Share"),
          ]),
          h(ButtonGroup, { "aria-label": "Composer", mobileMaterial: "glass" }, () => [
            h(ButtonGroup, { "aria-label": "Composer plus" }, () => h(Button, { uniform: true, "aria-label": "Add" }, () => "+")),
            h(ButtonGroup, { "aria-label": "Composer field" }, () => h(Input, { pill: true, "aria-label": "Message" })),
          ]),
          h(ButtonGroup, { "aria-label": "Content field" }, () => [h(Input, { "aria-label": "Docs" }), h(Button, null, () => "Go")]),
          h(ButtonGroup, { "aria-label": "Input group", mobileMaterial: "glass" }, () => [h("div", { "data-slot": "input-group" }), h(Button, null, () => "Go")]),
          h(ButtonGroup, { "aria-label": "Raw input", mobileMaterial: "glass" }, () => [h("input", { "aria-label": "Raw" }), h(Button, null, () => "Go")]),
          h(ButtonGroup, { "aria-label": "Mixed", mobileMaterial: "glass" }, () => [h(Input, { "aria-label": "Amount" }), h("div", { "data-slot": "input-group" }), h(Button, null, () => "Go")]),
        ]),
    )
    await flushVue()
    expect(mounted.container.querySelector('[aria-label="Zoom"]')!.getAttribute("data-mobile-material")).toBe("glass")
    expectations(mounted.container)
    mounted.unmount()
  })
})
