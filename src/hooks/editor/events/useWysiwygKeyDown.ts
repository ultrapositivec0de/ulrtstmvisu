import { useCallback } from 'react';
import { isImageAndProxyUrl } from '../../../lib/editorSync';
import { ActiveFormats } from '../../useWysiwygSync';
import { handleWysiwygBackspaceDelete } from './wysiwygDeletionHelpers';
import { handleWysiwygContainerEscapeEnter } from './wysiwygContainerEscapeHelpers';

interface WysiwygKeyDownConfig {
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  activeFormats: ActiveFormats;
  setActiveFormats: React.Dispatch<React.SetStateAction<ActiveFormats>>;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  tryHeadingEnterBreakout: (shiftKey?: boolean) => boolean;
  scrollCaretIntoView: (block?: ScrollLogicalPosition) => void;
  fmt: (marker: string) => void;
  fmtLine?: (prefix: string) => void;
  handleLink: () => void;
  insertHtmlAtCursor: (html: string) => void;
  handleIndent: () => void;
}

export function useWysiwygKeyDown({
  wysiwygRef,
  savedVisualRangeRef,
  activeFormats,
  setActiveFormats,
  updateContentFromWysiwyg,
  tryHeadingEnterBreakout,
  scrollCaretIntoView,
  fmt,
  fmtLine,
  handleLink,
  insertHtmlAtCursor,
  handleIndent,
}: WysiwygKeyDownConfig) {
  const handleWysiwygKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const isMod = e.ctrlKey || e.metaKey;

      if (e.key === 'Tab') {
        e.preventDefault();
        handleIndent();
        return;
      }

      // Backspace and Delete protection: Tag integrity & safe empty line deletion
      if ((e.key === 'Backspace' || e.key === 'Delete') && !isMod && wysiwygRef.current) {
        const handled = handleWysiwygBackspaceDelete({
          e,
          wysiwyg: wysiwygRef.current,
          savedVisualRangeRef,
          updateContentFromWysiwyg,
        });
        if (handled) return;
      }

      // 1. Single Enter on Heading or List breakout
      if ((e.key === 'Enter' || e.keyCode === 13) && !isMod && !e.shiftKey) {
        if (tryHeadingEnterBreakout(e.shiftKey)) {
          e.preventDefault();
          return;
        }

        // List item Enter breakout: exit empty list item into standard <p><br></p>
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && wysiwygRef.current) {
          const range = sel.getRangeAt(0);
          let liNode: HTMLElement | null = null;
          let curr: Node | null = range.startContainer;
          while (curr && curr !== wysiwygRef.current) {
            if (curr.nodeType === Node.ELEMENT_NODE && (curr as HTMLElement).tagName === 'LI') {
              liNode = curr as HTMLElement;
              break;
            }
            curr = curr.parentNode;
          }

          if (liNode) {
            const rawText = liNode.textContent || '';
            const cleanText = rawText.replace(/[\u200B\uFEFF\r\n\t\s\u00A0]/g, '');
            const hasMedia = !!liNode.querySelector('img, iframe, video, table');
            const isLiEmpty = cleanText.length === 0 && !hasMedia;

            if (isLiEmpty) {
              e.preventDefault();
              const listParent = liNode.parentElement;
              const p = document.createElement('p');
              p.innerHTML = '<br>';

              if (listParent && listParent.parentElement) {
                const allLis = Array.from(listParent.querySelectorAll('li'));
                if (allLis.length <= 1) {
                  listParent.parentElement.replaceChild(p, listParent);
                } else {
                  liNode.remove();
                  listParent.parentElement.insertBefore(p, listParent.nextSibling);
                }
              } else {
                liNode.replaceWith(p);
              }

              const newRange = document.createRange();
              newRange.selectNodeContents(p);
              newRange.collapse(true);
              sel.removeAllRanges();
              sel.addRange(newRange);
              savedVisualRangeRef.current = newRange.cloneRange();
              if (wysiwygRef.current) {
                wysiwygRef.current.focus({ preventScroll: true });
              }
              updateContentFromWysiwyg();
              return;
            }
          }
        }
      }

      if ((e.key === ' ' || e.key === 'Enter') && !isMod) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
          const node = sel.focusNode;
          if (node && node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent || '';
            const offset = sel.focusOffset;
            const headText = text.substring(0, offset);
            const words = headText.split(/[\s\n]/);
            const lastWord = words[words.length - 1];
            if (lastWord && isImageAndProxyUrl(lastWord.trim())) {
              e.preventDefault();
              const trimmedWord = lastWord.trim();
              const beforeWord = headText.substring(0, headText.length - lastWord.length);
              const afterCursor = text.substring(offset);

              node.nodeValue = beforeWord;

              const img = document.createElement('img');
              img.src = trimmedWord;
              img.alt = 'image';

              const parent = node.parentNode;
              if (parent) {
                const nextSib = node.nextSibling;
                parent.insertBefore(img, nextSib);

                const spacer = e.key === ' ' ? '\u00A0' : '\n';
                const suffixNode = document.createTextNode(spacer + afterCursor);
                parent.insertBefore(suffixNode, img.nextSibling);

                const newRange = document.createRange();
                newRange.setStart(suffixNode, 1);
                newRange.collapse(true);
                sel.removeAllRanges();
                sel.addRange(newRange);

                updateContentFromWysiwyg();
                return;
              }
            }
          }
        }
      }

      if (e.key === ' ' && !isMod) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
          const node = sel.focusNode;
          if (node && node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent || '';
            const offset = sel.focusOffset;
            if (offset === text.length) {
              let format = null;
              if (text === '#') format = '<h1>';
              else if (text === '##') format = '<h2>';
              else if (text === '###') format = '<h3>';
              else if (text === '####') format = '<h4>';
              else if (text === '>') format = 'blockquote';

              if (text === '-') {
                e.preventDefault();
                node.textContent = '';
                if (fmtLine) fmtLine('- ');
                else document.execCommand('insertUnorderedList', false);
                return;
              } else if (text === '1.') {
                e.preventDefault();
                node.textContent = '';
                if (fmtLine) fmtLine('1. ');
                else document.execCommand('insertOrderedList', false);
                return;
              } else if (format) {
                e.preventDefault();
                node.textContent = '';
                document.execCommand('formatBlock', false, format);
                return;
              }
            }
          }
        }
      }

      // Formatting keyboard shortcuts
      if (isMod) {
        if (e.key.toLowerCase() === 'b') {
          e.preventDefault();
          fmt('**');
          return;
        }
        if (e.key.toLowerCase() === 'i') {
          e.preventDefault();
          fmt('*');
          return;
        }
        if (e.key.toLowerCase() === 'k') {
          e.preventDefault();
          handleLink();
          return;
        }
      }

      if (e.shiftKey && isMod) {
        if (e.key.toLowerCase() === 'x') {
          e.preventDefault();
          fmt('~~');
          return;
        }
        if (e.key.toLowerCase() === 'c') {
          e.preventDefault();
          fmt('`');
          return;
        }
      }

      // On-the-fly markdown shortcut expander
      if (e.key === ' ') {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0);
          const startNode = range.startContainer;

          if (startNode.nodeType === Node.TEXT_NODE) {
            const textValue = startNode.nodeValue || '';
            const offset = range.startOffset;
            const headText = textValue.substring(0, offset);

            let match = false;
            let blockTag = '';
            let cmd = '';

            if (headText === '#') {
              blockTag = 'h1';
              match = true;
            } else if (headText === '##') {
              blockTag = 'h2';
              match = true;
            } else if (headText === '###') {
              blockTag = 'h3';
              match = true;
            } else if (headText === '####') {
              blockTag = 'h4';
              match = true;
            } else if (headText === '>') {
              blockTag = 'blockquote';
              match = true;
            } else if (headText === '-' || headText === '*') {
              cmd = 'insertUnorderedList';
              match = true;
            } else if (headText === '1.') {
              cmd = 'insertOrderedList';
              match = true;
            } else if (headText === '- [ ]') {
              blockTag = 'checklist';
              match = true;
            }

            if (match) {
              e.preventDefault();
              startNode.nodeValue = textValue.substring(offset);

              if (cmd) {
                if (cmd === 'insertUnorderedList' && fmtLine) {
                  fmtLine('- ');
                } else if (cmd === 'insertOrderedList' && fmtLine) {
                  fmtLine('1. ');
                } else {
                  document.execCommand(cmd, false);
                }
              } else if (blockTag === 'checklist') {
                insertHtmlAtCursor('<ul class="task-list"><li><input type="checkbox" style="margin-right: 0.5rem;" /> </li></ul>');
              } else if (blockTag === 'blockquote') {
                document.execCommand('formatBlock', false, '<blockquote>');
                const sel2 = window.getSelection();
                if (sel2 && sel2.rangeCount > 0) {
                  let curr = sel2.getRangeAt(0).startContainer;
                  if (curr.nodeType === Node.TEXT_NODE) curr = curr.parentNode as Node;
                  if ((curr as HTMLElement).tagName === 'BLOCKQUOTE') {
                    document.execCommand('formatBlock', false, '<p>');
                  }
                }
              } else if (blockTag) {
                document.execCommand('formatBlock', false, `<${blockTag}>`);
              }

              updateContentFromWysiwyg();
            }
          }
        }
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && wysiwygRef.current) {
          const range = sel.getRangeAt(0);
          let current: Node | null = range.startContainer;
          if (current.nodeType === Node.TEXT_NODE) current = current.parentNode;
          const spacer = (current as Element)?.closest?.('.table-spacer, [data-placeholder], [data-empty]');
          if (spacer && wysiwygRef.current.contains(spacer)) {
            spacer.removeAttribute('data-empty');
            spacer.removeAttribute('data-placeholder');
            spacer.classList.remove('table-spacer', 'top-spacer', 'bottom-spacer');
          }
        }
      }

      // Check if we are inside a table spacer or table cell when pressing Enter
      if (e.key === 'Enter') {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && wysiwygRef.current) {
          const range = sel.getRangeAt(0);
          let current: Node | null = range.startContainer;
          if (current.nodeType === Node.TEXT_NODE) current = current.parentNode;

          const spacer = (current as Element)?.closest?.('.table-spacer, [data-placeholder], [data-empty]');
          if (spacer && wysiwygRef.current.contains(spacer)) {
            e.preventDefault();
            spacer.removeAttribute('data-empty');
            spacer.removeAttribute('data-placeholder');
            spacer.classList.remove('table-spacer', 'top-spacer', 'bottom-spacer');
            document.execCommand('insertParagraph');
            updateContentFromWysiwyg();
            return;
          }

          const tableCell = (current as Element)?.closest?.('td, th');
          if (tableCell && wysiwygRef.current.contains(tableCell)) {
            e.preventDefault();
            document.execCommand('insertLineBreak');
            updateContentFromWysiwyg();
            return;
          }
        }
      }

      // Press Enter on empty line to break out of formatting containers
      if (e.key === 'Enter' && !e.shiftKey && wysiwygRef.current) {
        const handled = handleWysiwygContainerEscapeEnter({
          e,
          wysiwyg: wysiwygRef.current,
          activeFormats,
          setActiveFormats,
          savedVisualRangeRef,
          updateContentFromWysiwyg,
        });
        if (handled) return;
      }

      if (e.key === 'Enter') {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || !wysiwygRef.current) return;
        const range = sel.getRangeAt(0);

        let current: Node | null = range.startContainer;
        if (current.nodeType === Node.TEXT_NODE) current = current.parentNode;

        const isListItem = (current as Element)?.closest?.('li');
        if (isListItem && wysiwygRef.current.contains(isListItem)) {
          return;
        }

        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          try {
            document.execCommand('defaultParagraphSeparator', false, 'p');
          } catch {
            /* ignore */
          }
          document.execCommand('insertParagraph');

          setTimeout(() => {
            if (!wysiwygRef.current) return;
            const sel2 = window.getSelection();
            if (sel2 && sel2.rangeCount > 0) {
              let node = sel2.focusNode;
              while (node && node.nodeType !== Node.ELEMENT_NODE) node = node.parentNode;
              if (node && (node as HTMLElement).tagName === 'DIV' && !(node as HTMLElement).className) {
                const p = document.createElement('p');
                p.innerHTML = (node as HTMLElement).innerHTML || '<br>';
                if (node.parentNode) node.parentNode.replaceChild(p, node);
                const r = document.createRange();
                r.selectNodeContents(p);
                r.collapse(false);
                sel2.removeAllRanges();
                sel2.addRange(r);
              }
            }
            updateContentFromWysiwyg();
          }, 0);
          return;
        } else {
          e.preventDefault();
          document.execCommand('insertLineBreak');
          updateContentFromWysiwyg();
          if (window.scrollY !== 0 || window.scrollX !== 0) {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
          }
          scrollCaretIntoView('nearest');
          requestAnimationFrame(() => {
            if (window.scrollY !== 0 || window.scrollX !== 0) {
              window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
            }
            scrollCaretIntoView('nearest');
          });
          return;
        }
      }

      // Keep caret visible above widget for general typing and navigation
      requestAnimationFrame(() => {
        scrollCaretIntoView('nearest');
      });
    },
    [
      handleIndent,
      tryHeadingEnterBreakout,
      updateContentFromWysiwyg,
      fmt,
      fmtLine,
      handleLink,
      insertHtmlAtCursor,
      wysiwygRef,
      activeFormats,
      setActiveFormats,
      scrollCaretIntoView,
      savedVisualRangeRef,
    ]
  );

  return {
    handleWysiwygKeyDown,
  };
}
