import { cleanup, fireEvent, render, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { FileUploadFormDemo } from "../../components/docs/FileUploadDemos"
import { VueFileUploadDemo } from "../../components/docs/vue/VueFileUploadDemos"
import { flushVue } from "./harness"
import { mdxDeclarations } from "./mdxExports"
import { interact } from "./pair"

// Forms: Auth, "Upload file": the actions stand at a phone's bottom and under the files on desktop, and the main one
// follows the files (owner 29.12).
const viewport = vi.hoisted(() => ({ wide: false }))
vi.mock("@plexui/ui/hooks/useBreakpoints", () => ({ useBreakpoint: () => viewport.wide }))
vi.mock("@plexui/ui/components/FileUpload", async () => import("../../packages/ui/src/components/FileUpload"))
vi.mock("@plexui/vue/components/FileUpload", async () => import("../../packages/vue/src/components/FileUpload"))
vi.mock("../../components/docs/PreviewEmbed.module.css", () => ({ default: { Root: "PreviewEmbedRoot" } }))
vi.mock("../../components/docs/VuePreview", async () => ({
  VuePreview: (await import("../../components/docs/VuePreviewRuntime")).default,
}))

const template: unknown = new Function(
  `${mdxDeclarations("content/vue/components/auth-forms.mdx", ["uploadActions", "uploadFile"])}; return uploadFile;`,
)()
if (typeof template !== "string") throw new Error("The Auth upload template was not resolved")

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} })
})
afterEach(() => {
  cleanup()
  viewport.wide = false
  vi.unstubAllGlobals()
})

describe.each(["React", "Vue"])("%s Auth upload form", (framework) => {
  test.each([["phone", false], ["desktop", true]])("on a %s the main action follows the files", async (_name, wide) => {
    viewport.wide = wide
    render(framework === "React" ? <FileUploadFormDemo /> : <VueFileUploadDemo auth template={template} files="all" />)
    await flushVue()
    const page = within(document.body)
    const action = (name: string) => page.getByRole<HTMLButtonElement>("button", { name })
    const looks = () => ["Upload file", "Continue"].map((name) => `${action(name).dataset.color} ${action(name).dataset.variant}`)

    // One pair of actions: in the bottom toolbar on a phone, in the form on desktop, after the files in both
    for (const name of ["Upload file", "Continue"]) expect(action(name).closest('[data-placement="bottom"]') !== null).toBe(!wide)
    const last = page.getByRole("button", { name: "Remove non-citizen-travel-2026-approved-document.pdf" })
    expect(last.compareDocumentPosition(action("Upload file")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(action("Upload file").compareDocumentPosition(action("Continue")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(looks()).toEqual(["secondary soft", "primary solid"])
    expect(action("Continue").disabled).toBe(false)

    // From the keyboard: the focus goes to the next file by itself, and the last one leaves it on the status
    await interact(() => page.getByRole("button", { name: "Remove government-id-scan.pdf" }).focus())
    for (const next of ["Remove passport-photo.png", "Remove non-citizen-travel-2026-approved-document.pdf", null]) {
      await interact(() => fireEvent.click(document.activeElement!))
      await flushVue()
      if (next) expect(document.activeElement).toBe(page.getByRole("button", { name: next }))
    }
    expect(page.queryAllByRole("button", { name: /^Remove / })).toHaveLength(0)
    expect(looks()).toEqual(["primary solid", "secondary soft"])
    expect(action("Continue").disabled).toBe(true)
    // The keyboard is not left on the page's body
    expect(document.activeElement?.hasAttribute("data-file-removal-status")).toBe(true)
    expect(document.activeElement?.textContent?.trim()).toBe("No documents yet")
  })
})
