'use client';

import { useState, type ComponentProps } from 'react';
import { VueDemo } from './VueDemo';
import { VueFormExampleDemo } from './VueFormExamplesDemos';
import { removeFileWithFocus } from '../fileRemovalFocus';

// MDX cannot pass File objects to a client component, so the files the
// templates read (`files`, `file`) are created here: the same mock files as
// the React demos in FileUploadDemos.tsx. Like those demos, a preview sits in a
// `py-10` demo stage unless it is a whole screen with a stage of its own, with
// controls outside the stage when present.

function createMockFile(name: string, sizeKB: number, type: string): File {
  const bytes = new Uint8Array(sizeKB * 1024);
  return new File([bytes], name, { type });
}

const createMockFiles = () => [
  createMockFile('government-id-scan.pdf', 2100, 'application/pdf'),
  createMockFile('passport-photo.png', 340, 'image/png'),
  createMockFile('non-citizen-travel-2026-approved-document.pdf', 1500, 'application/pdf'),
];

type VueFileUploadDemoProps = ComponentProps<typeof VueDemo> & {
  /** Initial `files`: none, the three mock files, or only the first one. @default "none" */
  files?: 'none' | 'all' | 'first';
  /** An Auth form, whose template holds its own AuthFormStage. */
  auth?: boolean;
};

/** A VueDemo whose template can read `files` (File[]) and `file` (one File). */
export function VueFileUploadDemo({ files = 'none', auth = false, state, stageClassName = 'py-10', ...props }: VueFileUploadDemoProps) {
  const [scope] = useState(() => {
    const mockFiles = createMockFiles();
    return {
      files: files === 'all' ? mockFiles : files === 'first' ? mockFiles.slice(0, 1) : [],
      file: createMockFile('project-brief.pdf', 2400, 'application/pdf'),
      removeFileWithFocus,
    };
  });

  return auth ? (
    <VueFormExampleDemo {...props} auth state={{ ...scope, ...state }} />
  ) : (
    <VueDemo {...props} stageClassName={stageClassName} state={{ ...scope, ...state }} />
  );
}
