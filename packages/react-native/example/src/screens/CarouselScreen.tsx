import { useState } from "react"
import { ScrollView, View } from "react-native"
import { Button, Carousel, Pager, Text } from "@plexui/react-native"

/**
 * Carousels of four colored pictures: edge to edge, with a 12pt gap and a button that turns them as the app would, and
 * with a gap of 12.5 (a page off a whole pixel). Under them a pager 200pt high whose page scrolls a long list, and
 * one that does not turn by a swipe, moved by a button alone: a wheel over it in its move leaves the move be.
 */
export function CarouselScreen() {
  const [page, setPage] = useState(0)
  // Where the gap carousel's pictures stand as they move, a fractional page, and the most between two pages seen
  const [moved, setMoved] = useState({ at: 0, between: 0 })
  const [half, setHalf] = useState(0)
  const [tall, setTall] = useState(0)
  const [still, setStill] = useState(0)
  const [changes, setChanges] = useState<number[]>([])
  const colors = ["#D9480F", "#2B8A3E", "#1864AB", "#862E9C"]
  const pictures = colors.map((color, index) => (
    <View key={color} testID={`carousel-picture-${index}`} style={{ flex: 1, backgroundColor: color, alignItems: "center", justifyContent: "center" }}>
      <Text color="#FFFFFF">{`Picture ${index + 1}`}</Text>
    </View>
  ))
  return (
    <View style={{ gap: 12, padding: 16 }}>
      <Carousel aspectRatio={4 / 3} testID="carousel">
        {pictures}
      </Carousel>
      <Carousel
        aspectRatio={4 / 3}
        gap={12}
        page={page}
        onPageChange={setPage}
        onPageScroll={(at) => setMoved((was) => ({ at, between: Math.max(was.between, Math.min(at % 1, 1 - (at % 1))) }))}
        testID="carousel-gap"
      >
        {colors.map((color, index) => (
          <View key={color} testID={`carousel-gap-picture-${index}`} style={{ flex: 1, backgroundColor: color }} />
        ))}
      </Carousel>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setPage((value) => (value + 1) % 4)} testID="carousel-next">
        Next picture
      </Button>
      <Text testID="carousel-gap-position">{`At ${moved.at.toFixed(2)}, between ${moved.between.toFixed(2)}`}</Text>
      <Carousel aspectRatio={4 / 3} gap={12.5} counter={false} dotsBackground="prominent" onPageChange={setHalf} testID="carousel-half">
        {colors.map((color, index) => (
          <View key={color} testID={`carousel-half-picture-${index}`} style={{ flex: 1, backgroundColor: color }} />
        ))}
      </Carousel>
      <Text testID="carousel-half-page">{`Page ${half + 1}`}</Text>
      <View testID="pager-tall" style={{ height: 200 }}>
        <Pager page={tall} onPageChange={setTall} style={{ flex: 1 }}>
          <ScrollView testID="pager-tall-scroll">
            {Array.from({ length: 40 }, (_, index) => (
              <Text key={index} style={{ paddingVertical: 8 }}>{`Row ${index + 1}`}</Text>
            ))}
          </ScrollView>
          <View />
        </Pager>
      </View>
      <View testID="pager-still" style={{ height: 80 }}>
        <Pager
          page={still}
          onPageChange={(next) => {
            setStill(next)
            setChanges((was) => [...was, next])
          }}
          scrollEnabled={false}
          style={{ flex: 1 }}
        >
          {colors.slice(0, 3).map((color) => (
            <View key={color} style={{ flex: 1, backgroundColor: color }} />
          ))}
        </Pager>
      </View>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setStill((value) => (value === 0 ? 2 : 0))} testID="pager-still-move">
        Last or first page
      </Button>
      <Text testID="pager-still-changes">{`Changed by the pager: ${changes.join(", ") || "none"}`}</Text>
    </View>
  )
}
