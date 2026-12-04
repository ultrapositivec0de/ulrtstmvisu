import { useCallback, useRef, useState } from 'react';
import { useEditorStore } from '../../../store';
import { UploadBatchOptions } from '../../gallery/useImageUploadPipeline';

const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|heic|heif|avif|bmp|tiff|tif|jfif|svg)$/i;

export interface UseEditorDropUploadOptions {
  editorMode: 'visual' | 'markdown' | 'reading';
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  uploadImageFiles?: (rawFiles: File[], options?: UploadBatchOptions) => Promise<void>;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: any) => string;
}

function isDroppedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return IMAGE_EXT_RE.test(file.name || '');
}

function getRangeFromPoint(clientX: number, clientY: number): Range | null {
  if (typeof document === 'undefined') return null;
  if (typeof document.caretRangeFromPoint === 'function') {
    return document.caretRangeFromPoint(clientX, clientY);
  }
  const anyDoc = document as any;
  if (typeof anyDoc.caretPositionFromPoint === 'function') {
    const pos = anyDoc.caretPositionFromPoint(clientX, clientY);
    if (pos && pos.offsetNode) {
      const range = document.createRange();
      range.setStart(pos.offsetNode, pos.offset);
      range.collapse(true);
      return range;
    }
  }
  return null;
}

function getTextareaOffsetFromPoint(
  textarea: HTMLTextAreaElement,
  clientX: number,
  clientY: number
): number {
  const value = textarea.value ?? '';
  if (!value) return 0;

  const rect = textarea.getBoundingClientRect();
  const computed = window.getComputedStyle(textarea);
  const mirror = document.createElement('div');

  const propsToCopy = [
    'boxSizing',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'letterSpacing',
    'textTransform',
    'wordSpacing',
    'textIndent',
    'lineHeight',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'tabSize',
  ] as const;

  mirror.style.position = 'fixed';
  mirror.style.left = `${rect.left}px`;
  mirror.style.top = `${rect.top}px`;
  mirror.style.width = `${rect.width}px`;
  mirror.style.height = `${rect.height}px`;
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.wordBreak = 'break-word';
  mirror.style.overflow = 'auto';
  mirror.style.opacity = '0';
  mirror.style.pointerEvents = 'none';
  mirror.style.zIndex = '999999';

  for (const prop of propsToCopy) {
    (mirror.style as any)[prop] = computed[prop];
  }

  const textNode = document.createTextNode(value);
  mirror.appendChild(textNode);
  document.body.appendChild(mirror);

  try {
    mirror.scrollTop = textarea.scrollTop;
    mirror.scrollLeft = textarea.scrollLeft;

    const range = getRangeFromPoint(clientX, clientY);
    if (range && mirror.contains(range.startContainer)) {
      const offset =
        range.startContainer === textNode
          ? range.startOffset
          : Math.min(value.length, range.startOffset);
      return Math.max(0, Math.min(value.length, offset));
    }
  } finally {
    mirror.remove();
  }

  return textarea.selectionStart ?? value.length;
}

function escapeHtmlAttr(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeAltLabel(name: string): string {
  return (name || 'image').replace(/[[\]\r\n<>]/g, '').trim() || 'image';
}

export function useEditorDropUpload({
  editorMode,
  editorRef,
  wysiwygRef,
  uploadImageFiles,
  updateContentFromWysiwyg,
  notify,
  t,
}: UseEditorDropUploadOptions) {
  const [isDragOverEditor, setIsDragOverEditor] = useState(false);
  const dragDepthRef = useRef(0);

  const hasDraggedFiles = (e: React.DragEvent): boolean => {
    const types = e.dataTransfer?.types;
    if (!types) return false;
    return Array.from(types).includes('Files');
  };

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    if (editorMode === 'reading' || !hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragOverEditor(true);
  }, [editorMode]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (editorMode === 'reading' || !hasDraggedFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    if (!isDragOverEditor) {
      setIsDragOverEditor(true);
    }
  }, [editorMode, isDragOverEditor]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    if (editorMode === 'reading') return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragOverEditor(false);
    }
  }, [editorMode]);

  const replaceTokenInMarkdown = useCallback(
    (token: string, replacement: string) => {
      const currentText = editorRef.current?.value ?? useEditorStore.getState().content;
      const mdPattern = new RegExp(`!?\\[[^\\]]*\\]\\(#steem-upload-${token}\\)`, 'g');
      const nextText = currentText.replace(mdPattern, replacement);
      if (nextText === currentText) return false;

      if (editorRef.current) {
        const prevStart = editorRef.current.selectionStart ?? nextText.length;
        const delta = nextText.length - currentText.length;
        editorRef.current.value = nextText;
        const nextPos = Math.max(0, Math.min(nextText.length, prevStart + delta));
        try {
          editorRef.current.setSelectionRange(nextPos, nextPos);
        } catch {
          // ignore selection restoration errors
        }
      }
      useEditorStore.getState().setContent(nextText);
      return true;
    },
    [editorRef]
  );

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    if (editorMode === 'reading') return;
    if (!hasDraggedFiles(e)) return;

    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragOverEditor(false);

    const droppedFiles = Array.from(e.dataTransfer?.files || []);
    const imageFiles = droppedFiles.filter(isDroppedImageFile);

    if (imageFiles.length === 0) {
      if (droppedFiles.length > 0) {
        notify(t('dropImagesOnlyError'), 'error');
      }
      return;
    }

    if (!uploadImageFiles) return;

    // Capture drop target caret BEFORE opening format guard / async upload
    const capturedMode = editorMode;
    let markdownDropOffset: number | null = null;
    let visualDropRange: Range | null = null;

    if (capturedMode === 'markdown' && editorRef.current) {
      markdownDropOffset = getTextareaOffsetFromPoint(editorRef.current, e.clientX, e.clientY);
    } else if (capturedMode === 'visual' && wysiwygRef.current) {
      const pointRange = getRangeFromPoint(e.clientX, e.clientY);
      if (pointRange && wysiwygRef.current.contains(pointRange.commonAncestorContainer)) {
        visualDropRange = pointRange.cloneRange();
      } else {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && wysiwygRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)) {
          visualDropRange = sel.getRangeAt(0).cloneRange();
        }
      }
    }

    let tokens: string[] = [];

    await uploadImageFiles(imageFiles, {
      insertFirstAtCursor: false,
      onBatchReady: (resolvedFiles) => {
        const batchSeed = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        tokens = resolvedFiles.map((_, idx) => `${batchSeed}_${idx}`);

        if (capturedMode === 'markdown' && editorRef.current) {
          const baseText = editorRef.current.value ?? useEditorStore.getState().content;
          const insertPos = Math.max(0, Math.min(baseText.length, markdownDropOffset ?? baseText.length));
          const placeholders = resolvedFiles
            .map((file, idx) => `![Uploading ${sanitizeAltLabel(file.name)}...](#steem-upload-${tokens[idx]})`)
            .join('\n');

          const before = baseText.slice(0, insertPos);
          const after = baseText.slice(insertPos);
          const padBefore = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
          const padAfter = after.length > 0 && !after.startsWith('\n') ? '\n' : '';
          const insertedBlock = `${padBefore}${placeholders}${padAfter}`;
          const nextContent = before + insertedBlock + after;

          editorRef.current.value = nextContent;
          const caretAfter = insertPos + insertedBlock.length;
          try {
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(caretAfter, caretAfter);
          } catch {
            // ignore
          }
          useEditorStore.getState().setContent(nextContent);
        } else if (capturedMode === 'visual' && wysiwygRef.current) {
          const frag = document.createDocumentFragment();
          resolvedFiles.forEach((file, idx) => {
            const p = document.createElement('p');
            const a = document.createElement('a');
            a.setAttribute('href', `#steem-upload-${tokens[idx]}`);
            a.setAttribute('data-steem-upload-token', tokens[idx]);
            a.textContent = `⏳ ${sanitizeAltLabel(file.name)}...`;
            p.appendChild(a);
            frag.appendChild(p);
          });

          if (visualDropRange && wysiwygRef.current.contains(visualDropRange.commonAncestorContainer)) {
            visualDropRange.deleteContents();
            visualDropRange.insertNode(frag);
          } else {
            wysiwygRef.current.appendChild(frag);
          }
          updateContentFromWysiwyg(true);
        }
      },
      onFileUploaded: (file, finalUrl, exifTable, index) => {
        const token = tokens[index];
        if (!token) return;
        const altLabel = sanitizeAltLabel(file.name);
        const markdownImg = `![${altLabel}](${finalUrl})${exifTable ? `\n${exifTable}` : ''}`;

        if (wysiwygRef.current) {
          const anchor = wysiwygRef.current.querySelector(`a[href="#steem-upload-${token}"]`);
          if (anchor) {
            const img = document.createElement('img');
            img.setAttribute('src', finalUrl);
            img.setAttribute('alt', escapeHtmlAttr(altLabel));
            anchor.replaceWith(img);
            updateContentFromWysiwyg(true);
            return;
          }
        }

        replaceTokenInMarkdown(token, markdownImg);
      },
      onFileFailed: (_file, _err, index) => {
        const token = tokens[index];
        if (!token) return;

        if (wysiwygRef.current) {
          const anchor = wysiwygRef.current.querySelector(`a[href="#steem-upload-${token}"]`);
          if (anchor) {
            const parentP = anchor.parentElement;
            anchor.remove();
            if (parentP && parentP.tagName === 'P' && !parentP.textContent?.trim() && parentP.children.length === 0) {
              parentP.remove();
            }
            updateContentFromWysiwyg(true);
            return;
          }
        }

        replaceTokenInMarkdown(token, '');
      },
    });
  }, [editorMode, editorRef, wysiwygRef, uploadImageFiles, updateContentFromWysiwyg, notify, t, replaceTokenInMarkdown]);

  return {
    isDragOverEditor,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}
