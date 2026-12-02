import { startGlassLenses } from "@plexui/styles/glass"
import { useEffect } from "react"

/**
 * Starts the lenses of the kit's glass in this document, once (@plexui/styles/glass startGlassLenses): in Chromium
 * the rim of every glass of a bar bends what is under it, as iOS 27.2's does. Each glass component calls it.
 */
export function useGlassLenses() {
  useEffect(() => startGlassLenses(), [])
}
