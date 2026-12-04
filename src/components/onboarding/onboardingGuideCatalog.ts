import { type TranslationKey } from '../../locales';

export interface ResolvedGuideItem {
  id: string;
  context: string;
  title: string;
  description: string;
  isInteractiveInput?: boolean;
}

function cleanText(raw: string | null | undefined): string {
  return (raw || '').replace(/\s+/g, ' ').trim();
}

function findModalHeading(el: HTMLElement): string | null {
  const modalCard = el.closest('[class*="rounded-2xl"][class*="border-[var(--modal-border)]"], [class*="rounded-3xl"][class*="border-[var(--modal-border)]"]');
  if (modalCard) {
    const h = modalCard.querySelector('h3, h2');
    const txt = cleanText(h?.textContent);
    if (txt) return txt;
  }
  const dialog = el.closest('[role="dialog"]');
  if (dialog) {
    const h = dialog.querySelector('h3, h2');
    const txt = cleanText(h?.textContent);
    if (txt) return txt;
  }
  return null;
}

function detectContextLabel(el: HTMLElement, t: (k: TranslationKey) => string): { label: string; inModal: boolean } {
  const modalTitle = findModalHeading(el);
  if (modalTitle) {
    return { label: `${t('guideContextModal')}: ${modalTitle}`, inModal: true };
  }
  if (el.closest('#main-header')) {
    return { label: t('guideContextHeader'), inModal: false };
  }
  if (el.closest('.steem-widget-container')) {
    return { label: t('guideContextToolbar'), inModal: false };
  }
  if (el.closest('nav')) {
    return { label: t('guideContextBottomBar'), inModal: false };
  }
  if (el.closest('aside')) {
    return { label: t('guideContextSidebar'), inModal: false };
  }
  if (el.closest('#reader-view-root, [data-reader-root="true"]')) {
    return { label: t('guideContextReader'), inModal: false };
  }
  return { label: t('guideContextEditor'), inModal: false };
}

function extractElementLabel(el: HTMLElement): string {
  const aria = cleanText(el.getAttribute('aria-label'));
  if (aria) return aria;
  const titleAttr = cleanText(el.getAttribute('title'));
  if (titleAttr) return titleAttr;

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
    const parentField = el.closest('div, label');
    const labelEl = parentField?.querySelector('label');
    const labelTxt = cleanText(labelEl?.textContent);
    if (labelTxt) return labelTxt;
    const placeholder = cleanText(el.getAttribute('placeholder'));
    if (placeholder) return placeholder;
  }

  const text = cleanText(el.textContent);
  if (text && text.length <= 72) return text;
  if (text) return `${text.slice(0, 68)}...`;
  return '';
}

export function findInspectableElement(rawTarget: EventTarget | null): HTMLElement | null {
  if (!(rawTarget instanceof HTMLElement)) return null;
  if (rawTarget.closest('[data-guide-ui="true"]')) return null;

  const candidate = rawTarget.closest(
    '[data-guide], [data-tour], [data-tool], button, a, input, select, textarea, label, [role="button"], [role="tab"], #main-editor, .wysiwyg-editor'
  ) as HTMLElement | null;

  if (!candidate) return null;
  if ((candidate as HTMLButtonElement).disabled) return null;
  return candidate;
}

export function resolveGuideItemForElement(
  el: HTMLElement,
  t: (key: TranslationKey) => string
): ResolvedGuideItem {
  const { label: contextLabel, inModal } = detectContextLabel(el, t);
  const id = el.id || '';
  const tourId = el.getAttribute('data-tour') || '';
  const toolId = el.getAttribute('data-tool') || '';
  const titleAttr = cleanText(el.getAttribute('title'));
  const ariaAttr = cleanText(el.getAttribute('aria-label'));
  const rawLabel = extractElementLabel(el);

  // 1. Exact IDs in Header & Editor
  if (id === 'header-logo-button') {
    return {
      id: 'header-logo',
      context: contextLabel,
      title: t('guideItemLogoTitle'),
      description: t('guideItemLogoDesc'),
    };
  }
  if (id === 'view-toggle-editor') {
    return {
      id: 'view-editor',
      context: contextLabel,
      title: t('guideItemEditorTabTitle'),
      description: t('guideItemEditorTabDesc'),
    };
  }
  if (id === 'view-toggle-reader') {
    return {
      id: 'view-reader',
      context: contextLabel,
      title: t('guideItemReaderTabTitle'),
      description: t('guideItemReaderTabDesc'),
    };
  }
  if (id === 'header-theme-toggle-btn') {
    return {
      id: 'header-theme',
      context: contextLabel,
      title: t('guideItemThemeTitle'),
      description: t('guideItemThemeDesc'),
    };
  }
  if (id === 'main-editor' || el.classList.contains('wysiwyg-editor')) {
    return {
      id: 'main-editor',
      context: contextLabel,
      title: t('guideItemMainEditorTitle'),
      description: t('guideItemMainEditorDesc'),
      isInteractiveInput: true,
    };
  }

  // 2. Notification & Language popovers
  if (el.closest('.notification-container')) {
    return {
      id: 'header-notifications',
      context: contextLabel,
      title: t('guideItemNotificationsTitle'),
      description: t('guideItemNotificationsDesc'),
    };
  }
  if (el.closest('.lang-menu-container')) {
    return {
      id: 'header-language',
      context: contextLabel,
      title: t('guideItemLanguageTitle'),
      description: t('guideItemLanguageDesc'),
    };
  }

  // 3. Tour targets
  if (tourId === 'publish-preflight') {
    return {
      id: 'publish-preflight',
      context: contextLabel,
      title: t('guideItemPublishTitle'),
      description: t('guideItemPublishDesc'),
    };
  }
  if (tourId === 'drafts-media') {
    return {
      id: 'drafts-media',
      context: contextLabel,
      title: t('guideItemSidebarTitle'),
      description: t('guideItemSidebarDesc'),
    };
  }
  if (tourId === 'editor-modes') {
    return {
      id: 'editor-modes',
      context: contextLabel,
      title: t('tourStepModesTitle'),
      description: t('tourStepModesDesc'),
    };
  }
  if (tourId === 'format-toolbar') {
    return {
      id: 'format-toolbar',
      context: contextLabel,
      title: t('tourStepToolbarTitle'),
      description: t('tourStepToolbarDesc'),
    };
  }
  if (tourId === 'settings-themes' || titleAttr === t('settings') || rawLabel === t('settings')) {
    return {
      id: 'settings',
      context: contextLabel,
      title: t('guideItemSettingsTitle'),
      description: t('guideItemSettingsDesc'),
    };
  }

  // 4. Mobile Bottom Bar reading / text toggle
  if (el.closest('nav') && (titleAttr === t('modeReadingSwitchTitle') || rawLabel === t('modeReading'))) {
    return {
      id: 'mobile-reading-mode',
      context: contextLabel,
      title: t('guideItemReadingModeTitle'),
      description: t('guideItemReadingModeDesc'),
    };
  }
  if (el.closest('nav') && rawLabel === t('text')) {
    return {
      id: 'mobile-text-mode',
      context: contextLabel,
      title: t('guideItemTextModeTitle'),
      description: t('guideItemTextModeDesc'),
    };
  }

  // 5. Formatting tools inside Header or TamedWidget
  if (toolId) {
    return {
      id: `tool-${toolId}`,
      context: contextLabel,
      title: titleAttr || ariaAttr || toolId,
      description: t('guideItemFormatToolDesc'),
    };
  }

  // 6. Named key action buttons
  const actionLabel = titleAttr || ariaAttr || rawLabel;
  if (actionLabel === t('keys')) {
    return {
      id: 'keys',
      context: contextLabel,
      title: t('guideItemKeysTitle'),
      description: t('guideItemKeysDesc'),
    };
  }
  if (actionLabel === t('drafts')) {
    return {
      id: 'drafts',
      context: contextLabel,
      title: t('guideItemDraftsTitle'),
      description: t('guideItemDraftsDesc'),
    };
  }
  if (actionLabel === t('queue')) {
    return {
      id: 'queue',
      context: contextLabel,
      title: t('guideItemQueueTitle'),
      description: t('guideItemQueueDesc'),
    };
  }
  if (actionLabel === t('splitPost')) {
    return {
      id: 'split-post',
      context: contextLabel,
      title: t('guideItemSplitTitle'),
      description: t('guideItemSplitDesc'),
    };
  }
  if (actionLabel === t('exportMd')) {
    return {
      id: 'export-md',
      context: contextLabel,
      title: t('guideItemExportTitle'),
      description: t('guideItemExportDesc'),
    };
  }
  if (actionLabel === t('importMd')) {
    return {
      id: 'import-md',
      context: contextLabel,
      title: t('guideItemImportTitle'),
      description: t('guideItemImportDesc'),
    };
  }
  if (actionLabel === t('newPost')) {
    return {
      id: 'new-post',
      context: contextLabel,
      title: t('guideItemNewPostTitle'),
      description: t('guideItemNewPostDesc'),
    };
  }
  if (actionLabel === t('saveDraft') || actionLabel === t('ready')) {
    return {
      id: 'save-draft',
      context: contextLabel,
      title: t('guideItemSaveDraftTitle'),
      description: t('guideItemSaveDraftDesc'),
    };
  }
  if (actionLabel === t('installApp') || actionLabel === t('pwaBannerInstall')) {
    return {
      id: 'pwa-install',
      context: contextLabel,
      title: t('guideItemPwaInstallTitle'),
      description: t('guideItemPwaInstallDesc'),
    };
  }
  if (actionLabel === t('walletOpenHiddenOpsBtn')) {
    return {
      id: 'hidden-wallet',
      context: contextLabel,
      title: t('guideItemHiddenWalletTitle'),
      description: t('guideItemHiddenWalletDesc'),
    };
  }

  // 7. Modal tabs & form fields
  const isInput = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
  if (inModal && isInput) {
    return {
      id: `modal-input-${id || rawLabel}`,
      context: contextLabel,
      title: rawLabel || t('guideInitialTitle'),
      description: t('guideItemModalInputDesc'),
      isInteractiveInput: true,
    };
  }

  const isTabButton = el.classList.contains('border-b-2') || el.getAttribute('role') === 'tab';
  if (inModal && isTabButton && rawLabel) {
    return {
      id: `modal-tab-${rawLabel}`,
      context: contextLabel,
      title: rawLabel,
      description: t('guideItemModalTabDesc'),
    };
  }

  // 8. Universal contextual fallback so every control inside every modal & view is explained
  return {
    id: id || rawLabel || 'control',
    context: contextLabel,
    title: rawLabel || t('guideInitialTitle'),
    description: t('guideFallbackDesc'),
    isInteractiveInput: isInput,
  };
}
