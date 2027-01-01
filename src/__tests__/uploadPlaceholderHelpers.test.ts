import { describe, it, expect, beforeEach } from 'vitest';
import { useEditorStore } from '../store';
import {
  buildAnchoredFirstImageUploadOptions,
  createMarkdownCursorAnchor,
  replaceMarkdownUploadToken,
} from '../utils/editor/uploadPlaceholderHelpers';

describe('uploadPlaceholderHelpers anchored widget image insertion', () => {
  beforeEach(() => {
    useEditorStore.getState().setContent('');
  });

  it('anchors only the first uploaded image at captured markdown cursor even while user keeps typing elsewhere', () => {
    const textarea = document.createElement('textarea');
    textarea.value = 'Intro paragraph.\n\nOutro paragraph.';
    textarea.setSelectionRange(16, 16);
    useEditorStore.getState().setContent(textarea.value);

    const anchor = createMarkdownCursorAnchor(textarea);
    const editorRef = { current: textarea };
    const opts = buildAnchoredFirstImageUploadOptions({
      cursorAnchor: anchor,
      editorRef,
    });

    const f1 = new File(['a'], 'first.jpg', { type: 'image/jpeg' });
    const f2 = new File(['b'], 'second.jpg', { type: 'image/jpeg' });

    // Batch ready inserts placeholder ONLY for the first image at captured offset
    opts.onBatchReady([f1, f2]);
    expect(textarea.value).toContain('#steem-upload-');
    expect(textarea.value).toContain('first.jpg');
    expect(textarea.value).not.toContain('second.jpg');

    // Simulate user typing actively at the end while upload is in progress
    const extraTyped = ' Extra text typed during slow upload.';
    textarea.value = textarea.value + extraTyped;
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    useEditorStore.getState().setContent(textarea.value);

    // First image finishes uploading -> replaces placeholder in-place; second image ignored for text insertion
    opts.onFileUploaded(f1, 'https://cdn.steemitimages.com/first.jpg', '', 0);
    opts.onFileUploaded(f2, 'https://cdn.steemitimages.com/second.jpg', '', 1);

    expect(textarea.value).toBe(
      `Intro paragraph.\n![first.jpg](https://cdn.steemitimages.com/first.jpg)\n\nOutro paragraph.${extraTyped}`
    );
    expect(textarea.selectionStart).toBe(textarea.value.length);
    expect(textarea.value).not.toContain('second.jpg');
  });

  it('keeps caret steady when user is typing BEFORE the placeholder during upload completion', () => {
    const textarea = document.createElement('textarea');
    textarea.value = 'Start typing here\n![Uploading photo.jpg...](#steem-upload-tok_1)\nEnd.';
    textarea.setSelectionRange(5, 5); // right after "Start"
    useEditorStore.getState().setContent(textarea.value);

    replaceMarkdownUploadToken(textarea, 'tok_1', '![photo.jpg](https://cdn.steemitimages.com/very-long-url-hash/photo.jpg)');

    expect(textarea.selectionStart).toBe(5);
    expect(textarea.selectionEnd).toBe(5);
    expect(textarea.value).toContain('![photo.jpg](https://cdn.steemitimages.com/very-long-url-hash/photo.jpg)');
  });

  it('removes placeholder cleanly when upload of the first image fails', () => {
    const textarea = document.createElement('textarea');
    textarea.value = 'Before\n\nAfter';
    textarea.setSelectionRange(6, 6);
    useEditorStore.getState().setContent(textarea.value);

    const anchor = createMarkdownCursorAnchor(textarea);
    const opts = buildAnchoredFirstImageUploadOptions({
      cursorAnchor: anchor,
      editorRef: { current: textarea },
    });

    const f1 = new File(['a'], 'broken.jpg', { type: 'image/jpeg' });
    opts.onBatchReady([f1]);
    expect(textarea.value).toContain('broken.jpg');

    opts.onFileFailed(f1, new Error('Network error'), 0);
    expect(textarea.value).not.toContain('broken.jpg');
    expect(textarea.value).not.toContain('#steem-upload-');
  });
});
