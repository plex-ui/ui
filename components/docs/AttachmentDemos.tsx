'use client';

import { useEffect, useRef, useState } from 'react';
import { controlsTableStyle, Segments } from './ButtonDemos';
import { Attachment, AttachmentGroup } from '@plexui/ui/components/Attachment';
import { Clip } from '@plexui/ui/components/Icon';
import { ImageViewer } from '@plexui/ui/components/ImageViewer';
import { InputGroup } from '@plexui/ui/components/InputGroup';

type Attached = { key: string; file?: File; src?: string; name: string; description?: string; width?: number; height?: number };

/** The pictures the demos start with: a photograph and two drawings, at their own sizes */
export const ATTACHMENT_PICTURES = [
  { src: '/demo/lake.jpg', name: 'Lake.jpg', width: 900, height: 675 },
  { src: '/demo/picture-2.svg', name: 'Hills.svg', width: 400, height: 400 },
  { src: '/demo/picture-3.svg', name: 'Sunset.svg', width: 400, height: 400 },
];

let nextKey = 0;
const keyed = (attached: Omit<Attached, 'key'>): Attached => ({ key: `attached-${nextKey++}`, ...attached });

/**
 * The Overview: a comment field's attachments over its words (from the clip, pasted or dropped), each with its remove;
 * as a sent comment, its pictures in a gallery. A press on a picture opens them in an ImageViewer.
 */
export function AttachmentOverviewDemo() {
  const [layout, setLayout] = useState<'row' | 'gallery'>('row');
  const [attached, setAttached] = useState<Attached[]>(() => [
    keyed(ATTACHMENT_PICTURES[0]),
    keyed(ATTACHMENT_PICTURES[1]),
    keyed({ name: 'Brief.pdf', description: 'PDF · 240 KB' }),
  ]);
  const [viewing, setViewing] = useState<number | null>(null);
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement | null>(null);
  // The URLs made here for pictures: one goes as its picture is removed, the rest as the demo leaves
  const made = useRef(new Set<string>());
  useEffect(() => {
    const urls = made.current;
    return () => {
      for (const src of urls) URL.revokeObjectURL(src);
      urls.clear();
    };
  }, []);

  // A picture gets a URL of its own here, which the viewer opens too; any other file shows its symbol, name and size
  // The files taken at once: a picker's, a paste's and a drop's lists empty after their event
  const add = (files: Iterable<File>) => {
    const added = [...files].map((file) => {
      if (!file.type.startsWith('image/')) return keyed({ file, name: file.name });
      const src = URL.createObjectURL(file);
      made.current.add(src);
      return keyed({ src, name: file.name });
    });
    setAttached((now) => [...now, ...added]);
  };
  const remove = (item: Attached) => {
    if (item.src && made.current.delete(item.src)) URL.revokeObjectURL(item.src);
    setAttached((now) => now.filter((other) => other.key !== item.key));
  };
  const pictures = attached.filter((item) => item.src);
  const viewed = pictures.filter((item) => item.src).map(({ src, name, width, height }) => ({ src: src!, alt: name, width, height }));
  const open = (item: Attached) => {
    const at = viewed.findIndex((picture) => picture.src === item.src);
    if (at >= 0) setViewing(at);
  };

  const tiles = (removable: boolean, shown: Attached[]) =>
    shown.map((item) => (
      <Attachment
        key={item.key}
        src={item.src}
        file={item.file}
        name={item.name}
        description={item.description}
        width={item.width}
        height={item.height}
        onClick={item.src ? () => open(item) : undefined}
        onRemove={removable ? () => remove(item) : undefined}
      />
    ));

  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <Segments name="layout" options={['row', 'gallery'] as const} value={layout} onChange={setLayout} />
      </div>
      <div data-demo-stage className="flex-1 flex items-start justify-center py-12 w-full">
        {layout === 'row' ? (
          <div
            className="w-full max-w-96"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              add(event.dataTransfer.files);
            }}
          >
            <InputGroup>
              {attached.length ? (
                <InputGroup.Addon align="block-start">
                  <AttachmentGroup aria-label="Attached files">{tiles(true, attached)}</AttachmentGroup>
                </InputGroup.Addon>
              ) : null}
              <InputGroup.Textarea
                aria-label="Comment"
                rows={2}
                placeholder="Add a comment"
                value={text}
                onChange={(event) => setText(event.target.value)}
                onPaste={(event) => {
                  if (!event.clipboardData.files.length) return;
                  event.preventDefault();
                  add(event.clipboardData.files);
                }}
              />
              <InputGroup.Addon align="block-end">
                <InputGroup.Button uniform aria-label="Attach files" onClick={() => input.current?.click()}>
                  <Clip />
                </InputGroup.Button>
                <input
                  ref={input}
                  type="file"
                  multiple
                  hidden
                  onChange={(event) => {
                    if (event.target.files) add(event.target.files);
                    event.target.value = '';
                  }}
                />
              </InputGroup.Addon>
            </InputGroup>
          </div>
        ) : (
          <div className="flex w-full max-w-80 flex-col gap-2">
            <p className="m-0 text-sm">The light on the water, before the rain.</p>
            {pictures.length ? (
              <AttachmentGroup layout="gallery" aria-label="Pictures">
                {tiles(false, pictures)}
              </AttachmentGroup>
            ) : null}
          </div>
        )}
      </div>
      <ImageViewer images={viewed} open={viewing != null} onOpenChange={(next) => !next && setViewing(null)} index={viewing ?? 0} onIndexChange={setViewing} />
    </>
  );
}

/** The Overview of the viewer: a sent message's pictures, a press opening them one at a time at their size */
export function ImageViewerOverviewDemo() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const images = ATTACHMENT_PICTURES.map(({ src, name, width, height }) => ({ src, alt: name, width, height }));
  return (
    <div data-demo-stage className="flex-1 flex items-center justify-center py-12 w-full">
      <AttachmentGroup aria-label="Pictures">
        {ATTACHMENT_PICTURES.map((picture, at) => (
          <Attachment
            key={picture.src}
            src={picture.src}
            name={picture.name}
            onClick={() => {
              setIndex(at);
              setOpen(true);
            }}
          />
        ))}
      </AttachmentGroup>
      <ImageViewer images={images} open={open} onOpenChange={setOpen} index={index} onIndexChange={setIndex} />
    </div>
  );
}
