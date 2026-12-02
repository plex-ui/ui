import { useState } from "react"
import { View } from "react-native"
import { Button, Carousel, Text } from "@plexui/react-native"

/** Carousels of four colored pictures: edge to edge, and with a 12pt gap and a button that turns them as the app would. */
export function CarouselScreen() {
  const [page, setPage] = useState(0)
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
      <Carousel aspectRatio={4 / 3} gap={12} page={page} onPageChange={setPage} testID="carousel-gap">
        {colors.map((color, index) => (
          <View key={color} testID={`carousel-gap-picture-${index}`} style={{ flex: 1, backgroundColor: color }} />
        ))}
      </Carousel>
      <Button size="sm" color="secondary" variant="soft" onPress={() => setPage((value) => (value + 1) % 4)} testID="carousel-next">
        Next picture
      </Button>
    </View>
  )
}
