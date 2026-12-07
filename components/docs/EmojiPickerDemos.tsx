'use client';

import { useRef, useState } from 'react';
import { controlsTableStyle, Segments } from './ButtonDemos';
import { EmojiPicker, type EmojiPickerEmoji, type EmojiSkinTone } from '@plexui/ui/components/EmojiPicker';
import { SimpleSmile } from '@plexui/ui/components/Icon';
import { InputGroup } from '@plexui/ui/components/InputGroup';
import { Popover } from '@plexui/ui/components/Popover';
import { EMOJI_PICKER_EMOJIS as EMOJIS, EMOJI_PICKER_GROUPS as GROUPS } from './emojiPickerData';

/**
 * The Overview: a comment field whose emoji button opens the picker in a popover; the emoji chosen goes in at the
 * caret and to the front of the recent ones.
 */
export function EmojiPickerOverviewDemo() {
  const [columns, setColumns] = useState<'8' | '9'>('9');
  const [skinTonePicker, setSkinTonePicker] = useState<'swatch' | 'hand'>('swatch');
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('Looks great ');
  const [recents, setRecents] = useState(['👍', '❤️', '😂', '🔥', '🎉', '👀']);
  const [tone, setTone] = useState<EmojiSkinTone>(0);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const caret = useRef<[number, number] | null>(null);

  const put = (emoji: EmojiPickerEmoji) => {
    const [start, end] = caret.current ?? [text.length, text.length];
    setText(text.slice(0, start) + emoji.symbol + text.slice(end));
    const at = start + emoji.symbol.length;
    caret.current = [at, at];
    setRecents((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 18));
    setOpen(false);
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(at, at);
    });
  };

  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="columns" options={['8', '9'] as const} value={columns} onChange={setColumns} />
        <Segments name="skinTonePicker" options={['swatch', 'hand'] as const} value={skinTonePicker} onChange={setSkinTonePicker} />
      </div>
      <div data-demo-stage className="flex-1 flex items-start justify-center py-12 w-full">
        <InputGroup className="w-full max-w-96">
          <InputGroup.Textarea
            ref={field}
            aria-label="Comment"
            rows={2}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onSelect={(event) => {
              caret.current = [event.currentTarget.selectionStart, event.currentTarget.selectionEnd];
            }}
          />
          <InputGroup.Addon align="block-end">
            <Popover open={open} onOpenChange={setOpen}>
              <Popover.Trigger>
                <InputGroup.Button uniform aria-label="Emoji">
                  <SimpleSmile />
                </InputGroup.Button>
              </Popover.Trigger>
              <Popover.Content side="bottom" align="start" minWidth="auto">
                <EmojiPicker
                  emojis={EMOJIS}
                  groups={GROUPS}
                  recents={recents}
                  columns={Number(columns)}
                  skinTonePicker={skinTonePicker}
                  skinTone={tone}
                  onSkinToneChange={setTone}
                  onSelect={put}
                />
              </Popover.Content>
            </Popover>
          </InputGroup.Addon>
        </InputGroup>
      </div>
    </>
  );
}
