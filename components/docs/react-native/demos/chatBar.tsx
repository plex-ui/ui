import type { ReactNode } from 'react';
import { Avatar, IconButton, NavigationButton, Toolbar, useTheme } from '@plexui/react-native';
import { DotsHorizontal, DotsVertical, Phone, Video } from '@plexui/react-native/icons';

/**
 * A conversation's bar for the chat demos, floating over the transcript (its height is the ToolbarInsetProvider's top
 * inset): back, and the conversation's picture and name, a press on them for its details. iOS sets it as a messenger
 * does, the name over its status in a glass capsule and the picture in a glass circle at the end (`placement="top"`:
 * as Messages, the picture over the name's capsule; `"start"`: the picture and the name over its status from the
 * start, video, call and More in a glass group at the end); Android as Google Messages, an opaque bar with the picture
 * and the name from the start, call and more at the end.
 */
export function ChatBar({
  name = 'Lake trip',
  status = '3 members',
  typing,
  placement = 'end',
  canvasColor,
  onDetails,
  children,
}: {
  name?: string;
  status?: string;
  /** Who is typing, in the status's place on iOS (Toolbar.Title `typing`). */
  typing?: string;
  placement?: 'top' | 'start' | 'end';
  /** The screen's color under the bar, for its edge. */
  canvasColor?: string;
  onDetails?: () => void;
  /** A row under the bar, part of it: a pinned message. */
  children?: ReactNode;
}) {
  const theme = useTheme();
  const android = theme.isAndroid;
  const end = !android && placement !== 'top';
  return (
    <Toolbar floating background={android ? 'hard' : undefined} canvasColor={canvasColor}>
      <Toolbar.Leading>
        <NavigationButton action="back" />
      </Toolbar.Leading>
      <Toolbar.Title
        avatar={<Avatar name={name} variant="gradient" />}
        avatarPlacement={placement}
        subtitle={end ? status : undefined}
        typing={end ? typing : undefined}
        onPress={onDetails ?? (() => undefined)}
      >
        {name}
      </Toolbar.Title>
      {android ? (
        <Toolbar.Trailing>
          <IconButton icon={<Phone />} accessibilityLabel="Call" />
          <IconButton icon={<DotsVertical />} accessibilityLabel="More" />
        </Toolbar.Trailing>
      ) : placement === 'start' ? (
        <Toolbar.Trailing>
          <Toolbar.Group aria-label="Conversation actions">
            <IconButton icon={<Video />} accessibilityLabel="Video call" />
            <IconButton icon={<Phone />} accessibilityLabel="Call" />
            <IconButton icon={<DotsHorizontal />} accessibilityLabel="More" />
          </Toolbar.Group>
        </Toolbar.Trailing>
      ) : null}
      {children ? <Toolbar.Row>{children}</Toolbar.Row> : null}
    </Toolbar>
  );
}
