import type { SVGProps } from "react"
// A phone's magnifying glass: Tabler's search (MIT, as packages/icons-tabler-outlined ships it), whose ring (17 of
// 26), 2pt line and handle as long as the ring's radius stand nearest iOS's magnifyingglass of the kit's sets
const SearchLg = (props: SVGProps<SVGSVGElement>) => (
  <svg width="1em" height="1em" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M10 2C5.59357 2 2 5.59356 2 10C2 14.4064 5.59357 18 10 18C11.8442 18 13.5468 17.3714 14.9023 16.3164L20.293 21.707C20.6835 22.0976 21.3165 22.0976 21.707 21.707C22.0976 21.3165 22.0976 20.6835 21.707 20.293L16.3164 14.9023C17.3714 13.5468 18 11.8442 18 10C18 5.59356 14.4064 2 10 2ZM10 4C13.3256 4 16 6.67444 16 10C16 13.3256 13.3256 16 10 16C6.67445 16 4 13.3256 4 10C4 6.67444 6.67445 4 10 4Z"
      fill="currentColor"
    />
  </svg>
)
SearchLg.displayName = "SearchLg"
export default SearchLg
