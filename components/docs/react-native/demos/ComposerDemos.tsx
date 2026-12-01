import { useState } from 'react';
import { ToolbarInsetProvider } from '@plexui/react-native';
import { DemoControlBoolean, Segments, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import { GroupChat } from './chatScreen';

/** What the "+" does: nothing, a press, or a menu of what to attach. */
const ADDS = ['none', 'press', 'menu'] as const;
const ADD_ICONS = ['plus', 'paperclip'] as const;

/**
 * The composer with every setting, under the conversation pages' one chat (Message's group chat, its bar over it): what
 * is sent comes in as an outgoing message; the "+" adds by a press or opens a menu (a paperclip in its place, as a
 * messenger attaches); a microphone at the end records a voice message while the field is empty, the send button in
 * the field taking its place as soon as there is text; the emoji button in the field's end puts the emoji keyboard in
 * the keyboard's place.
 */
export const Overview = docsDemo(function Overview() {
  const [add, setAdd] = useState<(typeof ADDS)[number]>('menu');
  const [addIcon, setAddIcon] = useState<(typeof ADD_ICONS)[number]>('paperclip');
  const [voice, setVoice] = useState(true);
  const [emoji, setEmoji] = useState(true);
  const [disabled, setDisabled] = useState(false);
  return (
    <>
      <RNScreen screen fixed minHeight={720}>
        <ToolbarInsetProvider>
          <GroupChat composer={{ add, addIcon, voice, emoji, disabled }} />
        </ToolbarInsetProvider>
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <Segments name="add" options={ADDS} value={add} onChange={setAdd} />
        {add !== 'none' && <Segments name="addIcon" options={ADD_ICONS} value={addIcon} onChange={setAddIcon} />}
        <DemoControlBoolean name="onVoice" value={voice} onChange={setVoice} />
        <DemoControlBoolean name="endAdornment" value={emoji} onChange={setEmoji} />
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </DemoControlsBottom>
    </>
  );
});
