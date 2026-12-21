/**
 * Disables Chromium / Google Chrome / Android WebView Autofill, Password Manager,
 * and remote Spellcheck heuristics across all forms, inputs, textareas, and
 * contentEditable regions without interfering with checkboxes, radios, file pickers,
 * or non-textual controls.
 */

const TEXTUAL_INPUT_TYPES = new Set([
  '',
  'text',
  'password',
  'search',
  'email',
  'url',
  'tel',
  'number',
]);

const SHARED_PRIVACY_ATTRS: ReadonlyArray<readonly [string, string]> = [
  ['autocomplete', 'off'],
  ['autocorrect', 'off'],
  ['autocapitalize', 'off'],
  ['spellcheck', 'false'],
  ['aria-autocomplete', 'none'],
  ['data-lpignore', 'true'],
  ['data-1p-ignore', 'true'],
  ['data-bwignore', 'true'],
  ['data-dashlane-disabled', 'true'],
  ['data-gramm', 'false'],
  ['data-form-type', 'other'],
];

const FORM_PRIVACY_ATTRS: ReadonlyArray<readonly [string, string]> = [
  ['autocomplete', 'off'],
  ['data-lpignore', 'true'],
  ['data-1p-ignore', 'true'],
  ['data-bwignore', 'true'],
  ['data-form-type', 'other'],
];

const applyAttributes = (
  el: HTMLElement,
  attrs: ReadonlyArray<readonly [string, string]>,
) => {
  for (const [name, value] of attrs) {
    if (el.getAttribute(name) !== value) {
      el.setAttribute(name, value);
    }
  }
};

export const hardenElementAgainstBrowserAutofill = (el: Element): void => {
  if (!(el instanceof HTMLElement)) return;

  if (el instanceof HTMLFormElement) {
    applyAttributes(el, FORM_PRIVACY_ATTRS);
    return;
  }

  if (el instanceof HTMLInputElement) {
    const inputType = (el.getAttribute('type') || 'text').toLowerCase().trim();
    if (!TEXTUAL_INPUT_TYPES.has(inputType)) return;
    applyAttributes(el, SHARED_PRIVACY_ATTRS);
    return;
  }

  if (el instanceof HTMLTextAreaElement) {
    applyAttributes(el, SHARED_PRIVACY_ATTRS);
    return;
  }

  if (el.isContentEditable || el.hasAttribute('contenteditable')) {
    const ceVal = (el.getAttribute('contenteditable') || '').toLowerCase().trim();
    if (ceVal !== 'false') {
      if (el.getAttribute('spellcheck') !== 'false') {
        el.setAttribute('spellcheck', 'false');
      }
      if (el.getAttribute('autocorrect') !== 'off') {
        el.setAttribute('autocorrect', 'off');
      }
      if (el.getAttribute('data-gramm') !== 'false') {
        el.setAttribute('data-gramm', 'false');
      }
    }
  }
};

const TARGET_SELECTOR = 'form, input, textarea, [contenteditable]';

const hardenSubtree = (root: ParentNode) => {
  if (root instanceof Element) {
    hardenElementAgainstBrowserAutofill(root);
  }
  const matches = root.querySelectorAll?.(TARGET_SELECTOR);
  if (!matches) return;
  matches.forEach((node) => {
    hardenElementAgainstBrowserAutofill(node);
  });
};

let isObserverInstalled = false;

export const installBrowserAutofillGuard = (): (() => void) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const runInitialPass = () => {
    if (document.body) {
      hardenSubtree(document.body);
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runInitialPass, { once: true });
  } else {
    runInitialPass();
  }

  if (isObserverInstalled || typeof MutationObserver === 'undefined') {
    return () => {};
  }

  isObserverInstalled = true;
  const target = document.documentElement || document.body;
  if (!target) return () => {};

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof Element) {
            hardenSubtree(node);
          }
        });
      } else if (mutation.type === 'attributes' && mutation.target instanceof Element) {
        hardenElementAgainstBrowserAutofill(mutation.target);
      }
    }
  });

  observer.observe(target, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['autocomplete', 'spellcheck', 'contenteditable', 'type'],
  });

  return () => {
    observer.disconnect();
    isObserverInstalled = false;
  };
};
