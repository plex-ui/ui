import { useState } from 'react';
import { Button, EmojiPicker, Text } from '@plexui/react-native';
import { View } from 'react-native';
import { DemoControlBoolean, controlsTableStyle } from '../../ButtonDemos';
import { DemoControlsBottom, usePreviewEmbed } from '../../PreviewEmbed';
import { RNScreen, docsDemo } from '../RNScreen';
import data from './emoji-groups.json';

type Emoji = { symbol: string; name: string; group: string };

/**
 * Sample data: Unicode's emoji (no skin tones) in Unicode's groups, each with its Unicode name in sentence case. An
 * app brings its own, with keywords and the names its users search by.
 */
const GROUPS = (data as { group: string }[]).map(({ group }) => ({ id: group, label: group }));
const EMOJIS: Emoji[] = (data as { group: string; emojis: [string, string][] }[]).flatMap(({ group, emojis }) =>
  emojis.map(([symbol, name]) => ({ symbol, name, group })),
);

/**
 * The picker with every setting: a button opens it, a pick shows on the screen and joins the recent ones, which
 * stand first under Frequently Used. `closes` closes the sheet on a pick.
 */
export const Overview = docsDemo(function Overview() {
  // The sheet opens with the phone's screen in the page's preview, as the Bottom Sheet page's sheets do
  const embed = usePreviewEmbed() !== null;
  const [open, setOpen] = useState(embed);
  const [recents, setRecents] = useState(true);
  const [closes, setCloses] = useState(true);
  const [used, setUsed] = useState(['❤️', '👍', '😂', '🔥', '🙏']);
  const [chosen, setChosen] = useState<Emoji | null>(null);
  return (
    <>
      <RNScreen screen minHeight={200}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16, padding: 16, opacity: embed && open ? 0 : 1 }}>
          {chosen ? (
            <Text style={{ fontSize: 48, lineHeight: 58 }} accessibilityLabel={chosen.name}>
              {chosen.symbol}
            </Text>
          ) : null}
          <Button color="secondary" variant="outline" size="3xl" onPress={() => setOpen(true)}>
            Choose an emoji
          </Button>
        </View>
        <EmojiPicker
          open={open}
          onOpenChange={setOpen}
          emojis={EMOJIS}
          groups={GROUPS}
          recents={recents ? used : undefined}
          closes={closes}
          onSelect={(emoji: Emoji) => {
            setChosen(emoji);
            setUsed((was) => [emoji.symbol, ...was.filter((symbol) => symbol !== emoji.symbol)].slice(0, 16));
          }}
        />
      </RNScreen>
      <DemoControlsBottom style={controlsTableStyle}>
        <DemoControlBoolean name="recents" value={recents} onChange={setRecents} />
        <DemoControlBoolean name="closes" value={closes} onChange={setCloses} />
      </DemoControlsBottom>
    </>
  );
});
