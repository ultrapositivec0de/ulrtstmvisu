# Звіт про виконання Етапу 3: Прелоад модалок та захист від помилок підвантаження чанків

## Виконані зміни

### 1. Профілі прелоаду та мережеві/апаратні запобіжники (`src/components/modals/modalLoaders.ts`)
- Прибрано `loadHiddenWalletModal` із безумовного авто-прелоаду при старті. Модалки `HiddenWalletModal`, `AudioPresetsModal` та `ImageOptimizerModal` завантажуються виключно за наміром користувача.
- Додано `shouldSkipBackgroundPreload()`: фоновий idle-прелоад вимикається, якщо:
  - пристрій офлайн (`navigator.onLine === false`);
  - увімкнено економію трафіку (`navigator.connection?.saveData === true`);
  - повільний тип мережі (`effectiveType` у `['slow-2g', '2g']`);
  - активний `performanceMode` або `lowGpuMode` у `usePerformanceStore`.
- Додано `isStandalonePwa()` і розділено профілі `preloadFrequentModals()`:
  - **Web-профіль:** `SettingsModal`, `QuickStyleMenu`, `PublishModal`, `KeysModal`.
  - **PWA-профіль (`standalone`):** додатково `DraftsModal`, `TemplatesModal`, `QueueModal`.
- Додано єдиний helper `getModalPreloadHandlers(loader)` (`{ onPointerEnter, onPointerDown, onFocus }`), який тихо гасить помилки фонового прогріву.

### 2. Покриття прелоадом усіх тригерів модалок
Використано `getModalPreloadHandlers(loader)` у:
- `src/components/header/Header.tsx` (`loadQuickStyleMenu`)
- `src/components/header/HeaderRightActions.tsx` (`loadKeysModal`, `loadSettingsModal`, `loadPublishModal`)
- `src/components/header/HeaderDocumentToolsMenus.tsx` (`loadSplitPostModal`, `loadQueueModal`, `loadDraftsModal`)
- `src/components/header/HeaderThemeAndLangMenus.tsx` (`loadSettingsModal`)
- `src/components/common/MobileBottomBar.tsx` (`loadPublishModal`, `loadSettingsModal`)
- `src/components/modals/QuickStyleMenu.tsx` (`loadSettingsModal`, `loadAboutModal`)
- `src/components/reader/ReaderTopHeader.tsx` (`loadHiddenWalletModal`)
- `src/components/reader/profile/ReaderProfileBalancesCard.tsx` (`loadHiddenWalletModal`)
- `src/components/modals/keys/KeysVaultSection.tsx` (`loadHiddenWalletModal`)
- `src/components/modals/settings/SettingsGalleryAndVaultTabs.tsx` (`loadHiddenWalletModal`)
- `src/components/modals/settings/SettingsKeysAndPwaTabs.tsx` (`loadPwaInstructionsModal`)
- `src/components/modals/publish/PublishBeneficiariesSection.tsx` (`loadMentionsModal`)
- `src/components/modals/publish/PublishTagsSection.tsx` (`loadTagPresetsModal`, `loadTagGroupsModal`)
- `src/components/modals/publish/PublishAccountSelector.tsx` (`loadKeysModal`)
- `src/components/modals/DraftsModal.tsx` (`loadPublishModal`)
- `src/components/modals/QueueModal.tsx` (`loadUnlockPinModal`)
- `src/components/audio/AudioControlWidget.tsx` (`loadAudioPresetsModal`)
- `src/components/common/AccountSelector.tsx` (`loadKeysModal`, коли доступний `onOpenVaultManager`)
- `src/components/editor/toolsMap.tsx` + `src/components/editor/TamedWidget.tsx` (додано опціональний `preload` для `Import`, `Templates`, `Video` без порушення `e.preventDefault()` на `onPointerDown`)

### 3. Захист від збоїв завантаження чанків та Retry UI
- **`src/main.tsx`**: додано слухач `window.addEventListener('vite:preloadError', ...)`:
  - при `!navigator.onLine` не перезавантажує сторінку, а показує локалізоване сповіщення `modalLoadErrorOffline` через `useFeedbackStore`;
  - онлайн виконує одноразове перезавантаження (захист через `sessionStorage` ключ `steem_vite_preload_reload_ts` з вікном 15 с), при повторному збої показує сповіщення `chunkReloadNotice`.
- **`src/components/modals/ModalSuspenseBoundary.tsx`**:
  - додано локальний `ModalErrorBoundary` + `ModalErrorFallback` на дизайн-токенах `--modal-bg`, `--modal-border`, `--modal-radius`, `--modal-shadow`, `--text-main`, `--text-muted`, `--accent` з `overscroll-contain touch-none`;
  - реалізовано `createRetryableLazy`, що скидає кешовану відхилену обгортку `React.lazy` після помилки, щоб кнопка «Спробувати ще раз» реально повторно завантажувала чанк;
  - підключено `createRetryableLazy` та явні `onClose` у `AppModals.tsx`, `SecondaryModalsSection.tsx`, `GlobalOverlaysHost.tsx` (включно з `finishOptimizer(null)` для `ImageOptimizerModal`), `PwaFloatingBanner.tsx`.

### 4. Локалізація (`src/locales/{uk,en,es,ko}.ts`)
Синхронізовано 5 нових ключів у всіх чотирьох словниках:
- `modalLoadErrorTitle`
- `modalLoadErrorDesc`
- `modalLoadErrorOffline`
- `chunkReloadNotice`
- `retry`

## Верифікація
- `npm run test` — **12/12 файлів тестів (73/73 тестів) пройшли успішно** (включно з `locales.test.ts`).
- `compile_applet` (`tsc && vite build`) — **успішно**.
- `lint_applet` (`eslint`) — **0 помилок** (973 warnings, рівень baseline).
