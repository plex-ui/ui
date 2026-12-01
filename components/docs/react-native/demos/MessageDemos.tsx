import { useState } from 'react';
import { ToolbarInsetProvider } from '@plexui/react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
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
} from './chatScreen';

/**
 * A messenger's group chat with its bar and composer on the screen's edges, every message holding for its menu; the
 * last message takes every setting (on iOS the last of a run, and a single message, has the tail; on Android a run's
 * bubbles have small corners between them).
 */
export const Overview = docsDemo(function Overview() {
  const [direction, setDirection] = useState<MessageDirection>('outgoing');
  const [group, setGroup] = useState<MessageGroup>('single');
  const [status, setStatus] = useState<MessageStatus>('none');
  const [failed, setFailed] = useState(false);
  // The sender's name in the first bubble of an incoming run, and their picture by its last
  const [author, setAuthor] = useState(true);
  const [avatar, setAvatar] = useState(true);
  // The checks after an outgoing message's time
  const [receipt, setReceipt] = useState<MessageReceipt>('read');
  const [media, setMedia] = useState(false);
  const [menu, setMenu] = useState(true);
  const [reactions, setReactions] = useState(true);
  const [reacted, setReacted] = useState(true);
  // The time inside each bubble, as a messenger draws it: on the last line, at the reactions' end, over a photo
  const [time, setTime] = useState(true);
  const [typing, setTyping] = useState<(typeof TYPINGS)[number]>('none');
  return (
    <>
      <RNScreen screen fixed minHeight={720}>
        <ToolbarInsetProvider>
          <GroupChat
            settings={{ direction, group, status, failed, author, avatar, receipt, media, menu, reactions, reacted, time }}
            typing={TYPING_TEXT[typing]}
            onRetry={() => setFailed(false)}
          />
        </ToolbarInsetProvider>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="direction" options={DIRECTIONS} value={direction} onChange={setDirection} />
        <Segments name="group" options={GROUPS} value={group} onChange={setGroup} />
        <Segments name="status" options={STATUSES} value={status} onChange={setStatus} />
        <DemoControlBoolean name="failed" value={failed} onChange={setFailed} />
        <DemoControlBoolean name="author" value={author} onChange={setAuthor} />
        <DemoControlBoolean name="avatar" value={avatar} onChange={setAvatar} />
        <Segments name="receipt" options={RECEIPTS} value={receipt} onChange={setReceipt} />
        <DemoControlBoolean name="media" value={media} onChange={setMedia} />
        <DemoControlBoolean name="menu" value={menu} onChange={setMenu} />
        <DemoControlBoolean name="reactions" value={reactions} onChange={setReactions} />
        <DemoControlBoolean name="reacted" value={reacted} onChange={setReacted} />
        <DemoControlBoolean name="time" value={time} onChange={setTime} />
        <Segments name="typing" options={TYPINGS} value={typing} onChange={setTyping} />
      </DemoControlsBottom>
    </>
  );
});
