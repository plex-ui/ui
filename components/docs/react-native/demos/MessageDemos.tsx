import { useRef, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { Avatar, Composer, Message, Text, ThemeProvider, ToolbarInsetProvider, messageCanvasColor, useTheme, useToolbarInset } from '@plexui/react-native';
import { Clip } from '@plexui/react-native/icons';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { ChatBar } from './chatBar';
import {
  DIRECTIONS,
  GROUPS,
  GroupChat,
  RECEIPTS,
  STATUSES,
  TYPINGS,
  TYPING_TEXT,
  type MessageDirection,
  type MessageGroup,
  type MessageReceipt,
  type MessageStatus,
  type Scroller,
} from './chatScreen';

/** What the composer's "+" does: nothing, a press, or a menu of what to attach; its icon a plus or a paperclip. */
const ADDS = ['none', 'press', 'menu'] as const;
const ADD_ICONS = ['plus', 'paperclip'] as const;
/** The read checks' color: the outgoing bubble's own, or a messenger's blue set by the app (`--message-outgoing-check-read-color`). */
const READ_CHECK_COLORS = ['default', 'blue'] as const;
const READ_BLUE = { tokens: { '--message-outgoing-check-read-color': '#34B7F1' } };

/**
 * A messenger's group chat with its bar and composer on the screen's edges, every message holding for its menu; the
 * last message takes every message setting (on iOS the last of a run, and a single message, has the tail; on Android
 * a run's bubbles have small corners between them) and the composer every composer setting: what is sent comes in as
 * an outgoing message, the "+" adds by a press or opens a menu, a microphone records while the field is empty, the
 * emoji button in the field's end puts the emoji keyboard in the keyboard's place.
 */
export const Overview = docsDemo(function Overview() {
  const [direction, setDirection] = useState<MessageDirection>('outgoing');
  const [group, setGroup] = useState<MessageGroup>('single');
  const [status, setStatus] = useState<MessageStatus>('none');
  const [failed, setFailed] = useState(false);
  // The sender's name in the first bubble of an incoming run, and their picture by its last
  const [author, setAuthor] = useState(true);
  const [role, setRole] = useState(false);
  const [avatar, setAvatar] = useState(true);
  // The checks after an outgoing message's time, the messenger's word on what became of it: Messages' words under
  // the bubble (status) tell the same, so picking one puts the other away
  const [receipt, setReceipt] = useState<MessageReceipt>('read');
  const [readCheckColor, setReadCheckColor] = useState<(typeof READ_CHECK_COLORS)[number]>('default');
  const [media, setMedia] = useState(false);
  const [menu, setMenu] = useState(true);
  const [reactions, setReactions] = useState(true);
  const [reacted, setReacted] = useState(true);
  // The time inside each bubble, as a messenger draws it: on the last line, at the reactions' end, over a photo
  const [time, setTime] = useState(true);
  const [reply, setReply] = useState(true);
  const [edited, setEdited] = useState(false);
  const [replies, setReplies] = useState(false);
  const [typing, setTyping] = useState<(typeof TYPINGS)[number]>('none');
  // The composer's
  const [add, setAdd] = useState<(typeof ADDS)[number]>('menu');
  const [addIcon, setAddIcon] = useState<(typeof ADD_ICONS)[number]>('paperclip');
  const [voice, setVoice] = useState(true);
  const [emoji, setEmoji] = useState(true);
  const [disabled, setDisabled] = useState(false);
  return (
    <>
      <RNScreen screen fixed minHeight={720}>
        <ThemeProvider brand={readCheckColor === 'blue' ? READ_BLUE : undefined}>
          <ToolbarInsetProvider>
            <GroupChat
              settings={{ direction, group, status, failed, author, role, avatar, receipt, media, menu, reactions, reacted, time, reply, edited, replies }}
              typing={TYPING_TEXT[typing]}
              composer={{ add, addIcon, voice, emoji, disabled }}
              onRetry={() => setFailed(false)}
            />
          </ToolbarInsetProvider>
        </ThemeProvider>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="direction" options={DIRECTIONS} value={direction} onChange={setDirection} />
        <Segments name="group" options={GROUPS} value={group} onChange={setGroup} />
        <Segments
          name="status"
          options={STATUSES}
          value={status}
          onChange={(next) => {
            setStatus(next);
            if (next !== 'none') setReceipt('none');
          }}
        />
        <DemoControlBoolean name="failed" value={failed} onChange={setFailed} />
        <DemoControlBoolean name="author" value={author} onChange={setAuthor} />
        {author && direction === 'incoming' && <DemoControlBoolean name="role" value={role} onChange={setRole} />}
        <DemoControlBoolean name="avatar" value={avatar} onChange={setAvatar} />
        <Segments
          name="receipt"
          options={RECEIPTS}
          value={receipt}
          onChange={(next) => {
            setReceipt(next);
            if (next !== 'none') setStatus('none');
          }}
        />
        {receipt === 'read' && <Segments name="readCheckColor" options={READ_CHECK_COLORS} value={readCheckColor} onChange={setReadCheckColor} />}
        <DemoControlBoolean name="media" value={media} onChange={setMedia} />
        <DemoControlBoolean name="menu" value={menu} onChange={setMenu} />
        <DemoControlBoolean name="reactions" value={reactions} onChange={setReactions} />
        <DemoControlBoolean name="reacted" value={reacted} onChange={setReacted} />
        <DemoControlBoolean name="time" value={time} onChange={setTime} />
        {!media && <DemoControlBoolean name="reply" value={reply} onChange={setReply} />}
        {time && <DemoControlBoolean name="edited" value={edited} onChange={setEdited} />}
        {time && <DemoControlBoolean name="replies" value={replies} onChange={setReplies} />}
        <Segments name="typing" options={TYPINGS} value={typing} onChange={setTyping} />
        <Segments name="add" options={ADDS} value={add} onChange={setAdd} />
        {add !== 'none' && <Segments name="addIcon" options={ADD_ICONS} value={addIcon} onChange={setAddIcon} />}
        <DemoControlBoolean name="onVoice" value={voice} onChange={setVoice} />
        <DemoControlBoolean name="endAdornment" value={emoji} onChange={setEmoji} />
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </DemoControlsBottom>
    </>
  );
});

/** A real lake's photo, the group's new photo: the square under its line shows its middle. */
const GROUP_PHOTO = { uri: '/demo/lake.jpg' };

/**
 * The days and the service lines a group's history is made of, each way the messenger draws them: a past year's date,
 * a line with a quoted name, the group's new photo under its line, two names in one line, lines that wrap into two
 * capsules, a run of lines 2.67 apart, a later day, a message, the band where the unread messages start with today's
 * date under it, and a message after a line; the conversation's bar over them and its composer under them, as in the
 * Overview's chat.
 */
export const ServiceLines = docsDemo(function ServiceLines() {
  return (
    <RNScreen screen fixed minHeight={720}>
      <ToolbarInsetProvider>
        <GroupHistory />
      </ToolbarInsetProvider>
    </RNScreen>
  );
});

/** The history's screen, inside the preview's theme: its canvas, bar and composer the platform's and the scheme's. */
function GroupHistory() {
  const canvas = messageCanvasColor(useTheme());
  const bar = useToolbarInset();
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  // The message pinned under the bar, until its cross unpins it
  const [pinned, setPinned] = useState(true);
  // A message sent is followed to the history's end, as the messenger's
  const scroll = useRef<Scroller>(null);
  const follow = useRef(false);
  const name = (who: string) => <Text weight="semibold">{who}</Text>;
  return (
    <View style={{ flex: 1, backgroundColor: canvas }}>
      <ScrollView
        ref={scroll as never}
        onContentSizeChange={() => {
          if (!follow.current) return;
          follow.current = false;
          scroll.current?.scrollToEnd({ animated: true });
        }}
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', paddingTop: bar.top + 8, paddingBottom: bar.bottom + 8 }}
      >
        <Message.Time day="April 8, 2024" />
        <Message.System>{name('Anna')} created the group “Lake Weekend”</Message.System>
        <Message.System>{name('Marco')} joined the group via invite link</Message.System>
        <Message.System
          photo={<Image source={GROUP_PHOTO} resizeMode="cover" alt="Group photo" style={{ width: '100%', height: '100%' }} />}
        >
          {name('Anna')} changed the group photo
        </Message.System>
        <Message.System>
          {name('Anna')} invited {name('Nora Lindqvist')}
        </Message.System>
        <Message.System>{name('Deleted Account')} joined the group via invite link from {name('Marco')}</Message.System>
        <Message.System>{name('Anna')} changed the group name to “Lake Saturday, every week until September”</Message.System>
        <Message.Time day="March 13, 2025" />
        <Message.System>
          {name('Anna')} invited {name('Leo Martin')} and {name('Mia Chen')}
        </Message.System>
        <Message author="Mia Chen" avatar={<Avatar name="Mia Chen" variant="gradient" />} time="18:04">
          Thanks! Count me in for the first Saturday
        </Message>
        <Message.Unread />
        <Message.Time day="Today" />
        <Message.System>{name('Marco')} pinned “Leaving at 8 from the station”</Message.System>
        <Message author="Marco" avatar={<Avatar name="Marco" variant="gradient" />} time="09:20">
          Two seats left in the car
        </Message>
        {sent.map((words, index) => (
          <Message key={index} direction="outgoing" group={sent.length === 1 ? 'single' : index === 0 ? 'first' : index === sent.length - 1 ? 'last' : 'middle'} time="09:41" receipt="sent">
            {words}
          </Message>
        ))}
      </ScrollView>
      <ChatBar name="Lake Saturday" status="12 members" canvasColor={canvas}>
        {pinned ? (
          <Message.Pinned onPress={() => undefined} onClose={() => setPinned(false)}>
            Leaving at 8 from the station
          </Message.Pinned>
        ) : null}
      </ChatBar>
      <Composer
        floating
        canvasColor={canvas}
        value={text}
        onChangeText={setText}
        onSend={() => {
          const words = text.trim();
          if (words) {
            follow.current = true;
            setSent((was) => [...was, words]);
          }
          setText('');
        }}
        addIcon={<Clip />}
        onAdd={() => undefined}
        onVoice={() => undefined}
      />
    </View>
  );
}
