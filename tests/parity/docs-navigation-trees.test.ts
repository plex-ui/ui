import { expect, test } from "vitest"
import { buildDocsTreeNavigation } from "../../lib/docs-navigation"

// fumadocs caches the list of pages its page arrows step through (useFooterItems) under the tree's `$id`, for the
// life of the process. Two trees with no id of their own were both "0", and a server that had rendered a page of one
// gave the other's pages its arrows (Button → Menu, not Button Group). The components have one tree on the React, Vue
// and React Native pages (owner 04.12), with the React Native components that have no React page.
const empty = { name: "", children: [] }
const page = (name: string, url: string) => ({ type: "page" as const, name, url })
const tree = () => buildDocsTreeNavigation({
  docs: empty,
  components: { name: "Components", children: [page("Button", "/components/button")] },
  native: {
    name: "Components",
    children: [page("Button", "/react-native/components/button"), page("Message", "/react-native/components/message")],
  },
  icons: empty,
}, "components").tree
const urls = (root: ReturnType<typeof tree>) =>
  root.children.flatMap((node) => (node.type === "page" ? [node.url] : []))

test("the components tree lists the React Native components without a React page, under one id on every render", () => {
  expect(urls(tree())).toEqual(["/components/button", "/react-native/components/message"])
  expect(tree().$id).toBe("docs")
  expect(tree().$id).toBe(tree().$id)
})

// Owner 23.11: the sidebar lists the section of the top nav, the components, the docs or the icons, not all three
const sections = (section?: "components" | "docs" | "icons") =>
  buildDocsTreeNavigation(
    {
      docs: empty,
      components: { name: "Components", children: [{ type: "page" as const, name: "Button", url: "/components/button" }] },
      icons: { name: "Icons", children: [{ type: "page" as const, name: "Lucide", url: "/icons/lucide" }] },
    },
    section,
  ).tree
const groups = (root: ReturnType<typeof sections>) => root.children.filter((node) => node.type === "separator").map((node) => node.name)

test("each section's sidebar lists its own pages, under a tree id of its own", () => {
  expect(groups(sections("components"))).not.toContain("Get Started")
  expect(groups(sections("components"))).not.toContain("Icons")
  expect(groups(sections("docs"))).toEqual(["Get Started", "Foundations", "AI & Distribution"])
  expect(groups(sections("icons"))).toEqual(["Icons"])
  expect(new Set([sections("components").$id, sections("docs").$id, sections("icons").$id]).size).toBe(3)
  // Without a section, as the home page's drawer: every group
  expect(groups(sections())).toEqual(expect.arrayContaining(["Get Started", "Icons"]))
})
