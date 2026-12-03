import { cleanup, render } from "@testing-library/react"
import { createElement, createRef, Fragment, isValidElement, type ComponentType, type ReactElement, type ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, expect, test, vi } from "vitest"
import { copied } from "../../packages/react-native/src/internal/copied"

vi.mock("react-native", () => ({ Platform: { OS: "web" } }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const element = (node: ReactNode) => {
  expect(isValidElement(node)).toBe(true)
  return node as ReactElement<Record<string, unknown>>
}

const Slot: ComponentType<Record<string, unknown>> = () => null

test("copying static siblings renders the same markup without a missing-key warning", () => {
  const errors = vi.spyOn(console, "error").mockImplementation(() => {})
  // Variadic children, like static JSX siblings, need no explicit keys in the caller's tree.
  const source = createElement("section", null, createElement("span", null, "First"), createElement("span", null, "Second"))
  const original = renderToStaticMarkup(source)
  expect(errors).not.toHaveBeenCalled()
  expect(renderToStaticMarkup(copied(source))).toBe(original)
  expect(errors).not.toHaveBeenCalled()
})

test("nested fragments and child arrays keep their content without key warnings", () => {
  const errors = vi.spyOn(console, "error").mockImplementation(() => {})
  const source = (
    <section>
      <>
        <span>First</span>
        <><span>Second</span><span>Third</span></>
      </>
      <span>Fourth</span>
    </section>
  )
  expect(renderToStaticMarkup(copied(source))).toBe(renderToStaticMarkup(source))
  expect(errors).not.toHaveBeenCalled()
})

test("array copies preserve explicit keys and choose distinct stable keys for unkeyed siblings", () => {
  const source = createElement("section", null,
    createElement("span", { key: "__plex_copy_1" }, "First"),
    createElement("span", null, "Second"),
    createElement("span", { key: "1" }, "Third"),
    createElement("span", { key: "named" }, "Fourth"),
  )
  const keys = () => (element(copied(source)).props.children as ReactElement[]).map((child) => child.key)
  const first = keys()
  expect([first[0], first[2], first[3]]).toEqual(["__plex_copy_1", "1", "named"])
  expect(first[1]).not.toBeNull()
  expect(new Set(first).size).toBe(first.length)
  expect(keys()).toEqual(first)
  expect((source.props.children as ReactElement[])[1].key).toBeNull()
})

test("a single child keeps no key and a keyed fragment keeps its own key", () => {
  const source = <section><span>Only child</span></section>
  const copy = element(copied(source))
  expect(copy.key).toBeNull()
  expect(Array.isArray(copy.props.children)).toBe(false)
  expect(element(copy.props.children as ReactNode).key).toBeNull()
  expect(element(copied(<Fragment key="section"><span>Content</span></Fragment>)).key).toBe("section")
})

test("mounting and removing a copy leaves the caller's object and callback refs attached", () => {
  const outerRef = createRef<HTMLDivElement>()
  const childRef = vi.fn()
  const source = <div ref={outerRef}><span ref={childRef}>Content</span></div>
  const copy = copied(source)
  const view = render(<>{source}{copy}</>)
  const original = view.container.firstElementChild
  expect(outerRef.current).toBe(original)
  expect(childRef).toHaveBeenCalledTimes(1)
  expect(childRef).toHaveBeenLastCalledWith(original?.firstElementChild)
  view.rerender(<>{source}</>)
  expect(outerRef.current).toBe(original)
  expect(childRef).toHaveBeenCalledTimes(1)
  expect(source.props.ref).toBe(outerRef)
})

test("copies quiet overlay props and element-valued slots without changing handlers or render functions", () => {
  const ref = vi.fn()
  const handler = vi.fn()
  const renderContent = () => <span>Rendered later</span>
  const header = createElement(Slot, { ref, autoFocus: true, open: true, defaultOpen: true, visible: true })
  const source = <Slot ref={ref} header={header} onPress={handler} open>{renderContent}</Slot>
  const copy = element(copied(source))
  const copiedHeader = element(copy.props.header as ReactNode)
  expect(copy.props.ref).toBeUndefined()
  expect(copiedHeader.props.ref).toBeUndefined()
  expect(copy.props.open).toBe(false)
  expect(copiedHeader.props).toMatchObject({ autoFocus: false, open: false, defaultOpen: false, visible: false })
  expect(copy.props.onPress).toBe(handler)
  expect(copy.props.children).toBe(renderContent)
  expect(source.props.ref).toBe(ref)
  expect(header.props.open).toBe(true)
  expect(ref).not.toHaveBeenCalled()
})

test("ordinary data and style arrays preserve objects, empty slots and nested array structure", () => {
  const data = { value: "draft", open: true }
  const style = { opacity: 0.5 }
  const source = createElement(Slot, { data: [data, null, false, "label", 0, [data]], style: [style, null, [style]] })
  const copy = element(copied(source))
  expect(copy.props.data).toEqual(source.props.data)
  expect(copy.props.style).toEqual(source.props.style)
  expect((copy.props.data as unknown[])[0]).toBe(data)
  expect(((copy.props.data as unknown[])[5] as unknown[])[0]).toBe(data)
  expect((copy.props.style as unknown[])[0]).toBe(style)
  expect(data.open).toBe(true)
})
