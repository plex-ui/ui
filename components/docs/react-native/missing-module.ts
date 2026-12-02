// The docs bundle has no expo-blur, expo-glass-effect, @react-native-masked-view/masked-view or react-native-screens: @plexui/react-native requires
// them inside a try, so this throws as a missing package would, and the glass falls back to its blur and fill, a tab view to the kit's bar.
throw new Error('Not available in the docs: an optional peer of @plexui/react-native');
