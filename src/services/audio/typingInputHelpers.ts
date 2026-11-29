export type ActiveKeyboardMode = 'physical' | 'virtual';

export function isTextTypingTarget(target: EventTarget | null): target is HTMLElement {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
  if (el.tagName === 'INPUT') {
    const inputType = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'range', 'file', 'button', 'submit', 'reset', 'color'].includes(inputType);
  }
  return Boolean(el.closest('[contenteditable="true"]') || el.closest('.editor-area'));
}

export function buildStrokeSignature(key?: string, code?: string, inputType?: string): string {
  if (code === 'Space' || key === ' ' || key === 'Space') return 'space';
  if (
    key === 'Enter' ||
    key === '\n' ||
    key === '\r' ||
    code === 'Enter' ||
    code === 'NumpadEnter' ||
    inputType === 'insertLineBreak' ||
    inputType === 'insertParagraph'
  ) {
    return 'enter';
  }
  if (
    key === 'Backspace' ||
    code === 'Backspace' ||
    inputType === 'deleteContentBackward' ||
    inputType === 'deleteContent' ||
    inputType === 'deleteWordBackward' ||
    inputType === 'deleteSoftLineBackward' ||
    inputType === 'deleteHardLineBackward'
  ) {
    return 'backspace';
  }
  if (
    key === 'Delete' ||
    code === 'Delete' ||
    inputType === 'deleteContentForward' ||
    inputType === 'deleteWordForward' ||
    inputType === 'deleteSoftLineForward' ||
    inputType === 'deleteHardLineForward'
  ) {
    return 'delete';
  }
  if (key === 'Tab' || code === 'Tab') return 'tab';
  if (key && key.length > 0) {
    const single = key.length > 1 ? key.slice(-1) : key;
    return `char:${single.toLowerCase()}`;
  }
  return inputType ? `type:${inputType}` : 'unknown';
}

export function extractCompositionDelta(
  prevText: string,
  nextText: string
): { key: string; code: string; inputType: string; signature: string } | null {
  if (nextText === prevText) {
    return null;
  }

  if (nextText.length < prevText.length) {
    if (nextText === '' || prevText.startsWith(nextText) || prevText.includes(nextText)) {
      return {
        key: 'Backspace',
        code: 'Backspace',
        inputType: 'deleteContentBackward',
        signature: 'backspace',
      };
    }
  }

  let extractedChar: string;
  if (nextText.length > prevText.length) {
    if (nextText.length - prevText.length === 1) {
      let idx = 0;
      while (idx < prevText.length && prevText[idx] === nextText[idx]) {
        idx++;
      }
      extractedChar = nextText[idx] ?? nextText.slice(-1);
    } else {
      extractedChar = nextText.slice(-1);
    }
  } else if (nextText.length === prevText.length && nextText.length > 0) {
    let idx = 0;
    while (idx < prevText.length && prevText[idx] === nextText[idx]) {
      idx++;
    }
    extractedChar = nextText[idx] ?? nextText.slice(-1);
  } else if (nextText.length === 1) {
    extractedChar = nextText;
  } else {
    return {
      key: 'Backspace',
      code: 'Backspace',
      inputType: 'deleteContentBackward',
      signature: 'backspace',
    };
  }

  if (!extractedChar) return null;
  if (extractedChar === '\n' || extractedChar === '\r') {
    return {
      key: 'Enter',
      code: 'Enter',
      inputType: 'insertLineBreak',
      signature: 'enter',
    };
  }
  const code = extractedChar === ' ' ? 'Space' : '';
  return {
    key: extractedChar,
    code,
    inputType: 'insertCompositionText',
    signature: buildStrokeSignature(extractedChar, code),
  };
}
