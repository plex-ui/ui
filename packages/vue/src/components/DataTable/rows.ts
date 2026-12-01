/**
 * A table's row, of any shape. The Vue components are not generic over it, as React's are: `unknown` would refuse an
 * app's `ColumnDef<Person>` (its accessors take a Person), so the row stays open here, in this one place.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyRow = any
