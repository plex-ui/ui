'use client';

import React, { useRef, useState } from 'react';
import { FileUpload, FileCard, FileCardGroup } from '@plexui/ui/components/FileUpload';
import { Button } from '@plexui/ui/components/Button';
import { EmptyMessage } from '@plexui/ui/components/EmptyMessage';
import { Page } from '@plexui/ui/components/Page';
import { useBreakpoint } from '@plexui/ui/hooks/useBreakpoints';
import { AuthFormStage } from './AuthFormStage';
import { removeFileWithFocus } from './fileRemovalFocus';
import { controlsTableStyle, DemoControlBoolean } from './ButtonDemos';
import { ScreenPresentationControls, useScreenPresentation } from './ScreenPresentationControls';
import styles from './FileUploadDemos.module.css';

function createMockFile(name: string, sizeKB: number, type: string): File {
  const bytes = new Uint8Array(sizeKB * 1024);
  return new File([bytes], name, { type });
}

const MOCK_FILES = [
  createMockFile('government-id-scan.pdf', 2100, 'application/pdf'),
  createMockFile('passport-photo.png', 340, 'image/png'),
  createMockFile('non-citizen-travel-2026-approved-document.pdf', 1500, 'application/pdf'),
];

// A screen: its title, the files, and two actions at its bottom. The main action follows the files: Upload file
// while there are none, Continue once there is one (owner 29.12)
export function FileUploadDemo() {
  const list = useRef<HTMLDivElement>(null);
  const [files, setFiles] = useState<File[]>(MOCK_FILES);
  const [errorMessage, setErrorMessage] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const empty = files.length === 0;

  const removeFile = (index: number) => {
    removeFileWithFocus(list.current, index, () => setFiles((prev) => prev.filter((_, i) => i !== index)));
  };

  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="errorMessage" value={errorMessage} onChange={setErrorMessage} />
        <DemoControlBoolean name="disabled" value={disabled} onChange={setDisabled} />
      </div>
      <div data-demo-stage className={styles.Stage}><div className={styles.Frame}>
        <Page width="column" surface="grouped">
          <Page.Header>
            <Page.Bar>
              <Page.Title>Upload documents</Page.Title>
            </Page.Bar>
            <Page.Description>PDF, PNG or JPG, up to 10 MB each.</Page.Description>
          </Page.Header>
          {/* With no files the message stands in the middle of the screen's free room */}
          <Page.Content fill={empty}>
            <div ref={list} className={empty ? 'flex flex-1 flex-col' : undefined}>
              {!empty && (
                <FileCardGroup>
                  {files.map((file, index) => (
                    <FileCard
                      key={`${file.name}-${file.size}-${file.lastModified}`}
                      file={file}
                      disabled={disabled}
                      onRemove={() => removeFile(index)}
                    />
                  ))}
                </FileCardGroup>
              )}
              <div role="status" tabIndex={-1} data-file-removal-status className={empty ? 'flex flex-1 flex-col' : undefined}>
                {empty && (
                  <EmptyMessage size="sm">
                    <EmptyMessage.Title>No documents yet</EmptyMessage.Title>
                    <EmptyMessage.Description>Upload a file to continue.</EmptyMessage.Description>
                  </EmptyMessage>
                )}
              </div>
            </div>
          </Page.Content>
          <Page.Footer>
            <div className="flex flex-col gap-2">
              <FileUpload
                accept=".pdf,.png,.jpg,.jpeg"
                multiple
                maxFiles={5}
                maxSize={10 * 1024 * 1024}
                value={files}
                onValueChange={setFiles}
                showFiles={false}
                color={empty ? 'primary' : 'secondary'}
                errorMessage={errorMessage ? '“notes.docx” isn’t a PDF, PNG or JPG.' : undefined}
                disabled={disabled}
              />
              <Button
                color={empty ? 'secondary' : 'primary'}
                variant={empty ? 'soft' : 'solid'}
                size="3xl"
                pill
                block
                disabled={disabled || empty}
              >
                Continue
              </Button>
            </div>
          </Page.Footer>
        </Page>
      </div></div>
    </>
  );
}

// One list of cards: one file is a list of one, and without onRemove the cards are read-only
export function FileCardDemo() {
  const cards = useRef<HTMLDivElement>(null);
  const [removable, setRemovable] = useState(true);
  const [files, setFiles] = useState<File[]>(MOCK_FILES);

  const removeFile = (index: number) => {
    removeFileWithFocus(cards.current, index, () => {
      setFiles((prev) => prev.filter((_, i) => i !== index));
    });
  };

  return (
    <>
      <div data-demo-controls style={controlsTableStyle}>
        <DemoControlBoolean name="onRemove" value={removable} onChange={setRemovable} />
      </div>
      <div data-demo-stage className="py-10">
        <div ref={cards} className="w-[360px]">
          {files.length > 0 && <FileCardGroup>
            {files.map((file, index) => (
              <FileCard
                key={`${file.name}-${file.size}`}
                file={file}
                onRemove={removable ? () => removeFile(index) : undefined}
              />
            ))}
          </FileCardGroup>}
          <div role="status" tabIndex={-1} data-file-removal-status className={files.length > 0 ? 'sr-only' : 'text-center text-sm text-tertiary'}>
            {files.length > 0 ? '' : 'Files removed'}
          </div>
        </div>
      </div>
    </>
  );
}

// A step of signing up: as in the other Auth forms the actions stand at a phone's bottom, on desktop under the files.
// The main one follows the files, as on File Upload's own page (owner 29.12)
export function FileUploadFormDemo() {
  const presentation = useScreenPresentation();
  const wide = useBreakpoint('md');
  const list = useRef<HTMLDivElement>(null);
  const [files, setFiles] = useState<File[]>(MOCK_FILES);
  const empty = files.length === 0;

  const removeFile = (index: number) => {
    removeFileWithFocus(list.current, index, () => setFiles((prev) => prev.filter((_, i) => i !== index)));
  };

  const actions = (
    <div className="flex w-full flex-col gap-2">
      <FileUpload
        accept=".pdf,.png,.jpg,.jpeg"
        multiple
        maxFiles={5}
        maxSize={10 * 1024 * 1024}
        value={files}
        onValueChange={setFiles}
        showFiles={false}
        color={empty ? 'primary' : 'secondary'}
      />
      <Button color={empty ? 'secondary' : 'primary'} variant={empty ? 'soft' : 'solid'} size="3xl" pill block disabled={empty}>
        Continue
      </Button>
    </div>
  );

  return (
    <>
    <div data-demo-controls style={controlsTableStyle}><ScreenPresentationControls {...presentation} /></div>
    <AuthFormStage title="Upload documents" surface={presentation.surface} dialog={presentation.dialog} onDialogChange={presentation.setDialog} footer={actions}>
      <div className="w-[360px]">
        <div className="mb-6 text-center">
          <h3 data-auth-title className="text-2xl font-semibold tracking-tight">Upload documents</h3>
          <p data-auth-description className="text-secondary text-sm mt-1">PDF, PNG or JPG, up to 10 MB each.</p>
        </div>
        <div ref={list}>
          {!empty && (
            <FileCardGroup>
              {files.map((file, index) => (
                <FileCard key={`${file.name}-${file.size}-${file.lastModified}`} file={file} onRemove={() => removeFile(index)} />
              ))}
            </FileCardGroup>
          )}
          <div role="status" tabIndex={-1} data-file-removal-status className="sr-only">{empty ? 'No documents yet' : ''}</div>
        </div>
        {wide && <div className={empty ? undefined : 'mt-6'}>{actions}</div>}
      </div>
    </AuthFormStage>
    </>
  );
}
