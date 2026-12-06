import { useState } from 'react';
import { Attachment, AttachmentGroup, Composer, ImageViewer, Message, ToolbarInsetProvider, messageCanvasColor, useTheme, useToolbarInset } from '@plexui/react-native';
import { Clip } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { RNScreen, docsDemo } from '../RNScreen';
import { PICTURES } from './attachmentData';
import { ChatBar } from './chatBar';

type Picture = (typeof PICTURES)[number];
type Attached = { key: number; picture?: Picture; name: string; fileSize?: number };
type Sent = { key: number; text: string; pictures: Picture[]; files: Attached[] };

/**
 * A chat's composer with what is attached over its field: the clip attaches the next picture, each tile's remove takes
 * it away and a press opens it; the send puts them in a message, its pictures a gallery under its words, then its files.
 */
function Chat() {
  const bar = useToolbarInset();
  const canvas = messageCanvasColor(useTheme());
  const [text, setText] = useState('');
  const [next, setNext] = useState(3);
  const [attached, setAttached] = useState<Attached[]>([
    { key: 0, picture: PICTURES[0], name: PICTURES[0].name },
    { key: 1, picture: PICTURES[1], name: PICTURES[1].name },
    { key: 2, name: 'Brief.pdf', fileSize: 245760 },
  ]);
  const [sent, setSent] = useState<Sent[]>([]);
  const [viewing, setViewing] = useState<{ pictures: Picture[]; index: number } | null>(null);
  const pictures = attached.flatMap((one) => (one.picture ? [one.picture] : []));
  const view = (shown: Picture[], picture: Picture) => setViewing({ pictures: shown, index: shown.indexOf(picture) });
  return (
    <View style={{ flex: 1, backgroundColor: canvas }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: 8, gap: 8 }}>
        <Message group="single">Send me the photos from the trip</Message>
        {sent.map((message) => (
          <View key={message.key} style={{ gap: 4 }}>
            {message.pictures.length > 0 ? (
              <View style={{ alignSelf: 'flex-end', width: 240, marginEnd: 16 }}>
                <AttachmentGroup layout="gallery" accessibilityLabel="Pictures">
                  {message.pictures.map((picture) => (
                    <Attachment key={picture.name} source={picture.source} name={picture.name} width={picture.width} height={picture.height} onPress={() => view(message.pictures, picture)} />
                  ))}
                </AttachmentGroup>
              </View>
            ) : null}
            {message.files.length > 0 ? (
              <AttachmentGroup accessibilityLabel="Files" style={{ alignSelf: 'flex-end', justifyContent: 'flex-end', maxWidth: 240, marginEnd: 16 }}>
                {message.files.map((file) => (
                  <Attachment key={file.key} name={file.name} fileSize={file.fileSize} />
                ))}
              </AttachmentGroup>
            ) : null}
            {message.text ? (
              <Message direction="outgoing" group="single">
                {message.text}
              </Message>
            ) : null}
          </View>
        ))}
      </ScrollView>
      <ChatBar canvasColor={canvas} />
      <Composer
        value={text}
        onChangeText={setText}
        // With something attached a send with no words too; with nothing, as the words say
        canSend={attached.length > 0 || undefined}
        onSend={() => {
          setSent((was) => [...was, { key: was.length, text: text.trim(), pictures, files: attached.filter((one) => !one.picture) }]);
          setText('');
          setAttached([]);
        }}
        addIcon={<Clip />}
        onAdd={() => {
          const picture = PICTURES[next % PICTURES.length];
          setAttached((was) => [...was, { key: next, picture, name: picture.name }]);
          setNext(next + 1);
        }}
        onVoice={() => undefined}
        accessory={
          attached.length > 0 ? (
            <AttachmentGroup accessibilityLabel="Attached files">
              {attached.map((one) => (
                <Attachment
                  key={one.key}
                  source={one.picture?.source}
                  name={one.name}
                  fileSize={one.fileSize}
                  onPress={one.picture ? () => view(pictures, one.picture!) : undefined}
                  onRemove={() => setAttached((was) => was.filter((other) => other.key !== one.key))}
                />
              ))}
            </AttachmentGroup>
          ) : undefined
        }
      />
      <ImageViewer images={viewing?.pictures ?? []} open={viewing != null} onOpenChange={(open: boolean) => (open ? undefined : setViewing(null))} index={viewing?.index ?? 0} onIndexChange={(index: number) => setViewing((was) => (was ? { ...was, index } : was))} />
    </View>
  );
}

export const Overview = docsDemo(function Overview() {
  return (
    <RNScreen screen minHeight={600}>
      <ToolbarInsetProvider>
        <Chat />
      </ToolbarInsetProvider>
    </RNScreen>
  );
});
