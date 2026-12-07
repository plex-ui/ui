import { useState } from 'react';
import { Composer, MentionList, Message, ToolbarInsetProvider, messageCanvasColor, useTheme, useToolbarInset } from '@plexui/react-native';
import { Chats } from '@plexui/react-native/icons';
import { ScrollView, View } from 'react-native';
import { RNScreen, docsDemo } from '../RNScreen';
import { ChatBar } from './chatBar';
import { MENTION_CHANNELS, MENTION_PEOPLE } from './mentionListData';

const CHANNELS = MENTION_CHANNELS.map((channel) => ({ ...channel, start: <Chats /> }));

/**
 * A team's chat: @ in the composer lists the people over its field, # the channels; a press puts the name in at the
 * caret, the keyboard staying up, and the send puts the words in a message.
 */
function Chat() {
  const bar = useToolbarInset();
  const canvas = messageCanvasColor(useTheme());
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  return (
    <View style={{ flex: 1, backgroundColor: canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: 8, gap: 8 }}>
        <Message group="single">Who can look at the launch screens today?</Message>
        {sent.map((words, key) => (
          <Message key={key} direction="outgoing" group="single">
            {words}
          </Message>
        ))}
      </ScrollView>
      <ChatBar name="Launch" status="5 members" canvasColor={canvas} />
      <MentionList items={MENTION_PEOPLE}>
        <MentionList trigger="#" items={CHANNELS} accessibilityLabel="Channels">
          <Composer
            value={text}
            onChangeText={setText}
            onSend={() => {
              setSent((was) => [...was, text.trim()]);
              setText('');
            }}
            onVoice={() => undefined}
          />
        </MentionList>
      </MentionList>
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
