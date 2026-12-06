import { useState } from 'react';
import { Attachment, AttachmentGroup, ImageViewer, Text, useTheme } from '@plexui/react-native';
import { View } from 'react-native';
import { RNScreen, docsDemo } from '../RNScreen';
import { PICTURES } from './attachmentData';

/** A row of pictures, a press opening the viewer at the one pressed */
export const Overview = docsDemo(function Overview() {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  return (
    <RNScreen screen minHeight={560}>
      <View style={{ flex: 1, padding: 16, gap: 12, justifyContent: 'center', backgroundColor: theme.colors.background }}>
        <Text variant="headline">Trip photos</Text>
        <AttachmentGroup accessibilityLabel="Photos">
          {PICTURES.map((picture, place) => (
            <Attachment key={picture.name} source={picture.source} name={picture.name} onPress={() => (setIndex(place), setOpen(true))} />
          ))}
        </AttachmentGroup>
      </View>
      <ImageViewer images={PICTURES} open={open} onOpenChange={setOpen} index={index} onIndexChange={setIndex} />
    </RNScreen>
  );
});
