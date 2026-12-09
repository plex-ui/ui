import { useSyncExternalStore } from "react"

/** Where the gallery's Toaster puts iOS's toasts: the default, Telegram's panel at the bottom, or the banners from the top. */
export type ToastPlacement = "bottom" | "top"

let placement: ToastPlacement = "bottom"
const listeners = new Set<() => void>()

export function setToastPlacement(next: ToastPlacement) {
  placement = next
  listeners.forEach((listener) => listener())
}

export function useToastPlacement() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => placement,
    () => placement,
  )
}
