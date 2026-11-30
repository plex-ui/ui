import { Avatar, IconButton, NavigationButton, Toolbar, useTheme } from '@plexui/react-native';
import { DotsVertical, Phone } from '@plexui/react-native/icons';

/**
 * A conversation's bar for the chat demos, floating over the transcript (its height is the ToolbarInsetProvider's top
 * inset): back, and the conversation's picture and name, a press on them for its details. iOS sets it as Messages does,
 * the picture over the name's capsule; Android as Google Messages, an opaque bar with the picture and the name from the
 * start, call and more at the end.
 */
export function ChatBar({ name = 'Lake trip', onDetails }: { name?: string; onDetails?: () => void }) {
  const theme = useTheme();
  const android = theme.isAndroid;
  return (
    <Toolbar floating background={android ? 'hard' : undefined}>
      <Toolbar.Leading>
        <NavigationButton action="back" />
      </Toolbar.Leading>
      <Toolbar.Title avatar={<Avatar name={name} variant="gradient" />} onPress={onDetails ?? (() => undefined)}>
        {name}
      </Toolbar.Title>
      {android ? (
        <Toolbar.Trailing>
          <IconButton icon={<Phone />} accessibilityLabel="Call" />
          <IconButton icon={<DotsVertical />} accessibilityLabel="More" />
        </Toolbar.Trailing>
      ) : null}
    </Toolbar>
  );
}
