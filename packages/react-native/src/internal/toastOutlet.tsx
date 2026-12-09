import { createElement, useEffect, useLayoutEffect, useState, useSyncExternalStore, type ComponentType } from "react"

/**
 * Where the toasts stand: in the app's Toaster, or over the overlay opened last (a sheet, a dialog, a menu) while one is
 * open, so a toast shown then stands over it and takes its own touches, the overlay's backdrop the rest. The Toaster
 * gives its body and props; each open overlay holds an outlet, and the last one draws them. Not part of the API.
 */
type Host = { Body: ComponentType<never>; props: object }

let host: Host | null = null
const outlets: symbol[] = []
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const covered = () => outlets.length > 0
const never = () => false

/** The Toaster's body and props, for the outlet over an open overlay; whether one is open, which then draws them. */
export function useToastHost<P extends object>(Body: ComponentType<P>, props: P): boolean {
  useLayoutEffect(() => {
    host = { Body: Body as ComponentType<never>, props }
    emit()
  })
  useEffect(
    () => () => {
      host = null
      emit()
    },
    [],
  )
  return useSyncExternalStore(subscribe, covered, never)
}

/** An overlay's place for the toasts: while it is open and the last one opened, it draws them over itself. */
export function ToastOutlet({ active }: { active: boolean }) {
  const [id] = useState(() => Symbol("toast outlet"))
  useLayoutEffect(() => {
    if (!active) return
    outlets.push(id)
    emit()
    return () => {
      const index = outlets.indexOf(id)
      if (index >= 0) outlets.splice(index, 1)
      emit()
    }
  }, [active, id])
  const top = useSyncExternalStore(
    subscribe,
    () => outlets[outlets.length - 1] === id,
    never,
  )
  const current = useSyncExternalStore(
    subscribe,
    () => host,
    () => null,
  )
  // Told it stands over an overlay, whose window the system does not resize for the keyboard
  return top && current ? createElement(current.Body, { ...current.props, inOverlay: true } as never) : null
}
