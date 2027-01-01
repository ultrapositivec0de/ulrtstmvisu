# Повторний комплексний аудит стабільності, зв’язків, пропсів і бандлу UltraEditor

**Дата перевірки:** 2027-01-01  
**Версія проєкту:** `4.8.21`  
**Обсяг перевірки:** `388` вихідних файлів у `src/` (`380` `.ts`/`.tsx`, `154` `.tsx`, `90 132` рядків коду) + `dist/` production build + `src-tauri/` конфігурація версій.

---

## 1. Короткий підсумок

- **Збірка, типізація, лінтинг, тести та безпека залежностей — зелені:**
  - `tsc && vite build`: **успішно** (код `0`).
  - `eslint .`: **0 помилок**, `911` попереджень (переважно `@typescript-eslint/no-explicit-any` — `868`).
  - `vitest run`: **12/12 тестових файлів, 73/73 тестів пройдено**.
  - `npm run check:tauri`: **успішно**, усі версії `npm` та `crates.io` узгоджені.
  - `npm audit --omit=dev`: **0 вразливостей** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0`).
- **Архітектура та зв’язки (`WorkspaceContext` + Modal Bridges + Zustand):** суттєво стабілізована після попередніх етапів рефакторингу.
  - `src/App.tsx` скорочено до **14 рядків**.
  - `src/stores/` об’єднано у єдиний **`src/store/` (23 файли, 22 активні Zustand-стори, 0 невикористовуваних)**.
  - У **17 перевірених модальних мостах** (`CoreModalBridges`, `ContentModalBridges`, `UtilityModalBridges`) та `SidebarMediaResultsList`, `SidebarGalleryControlsPanel`, `HeaderRightActions` виявлено **0 пропущених обов’язкових пропсів і 0 зайвих пропсів**.
  - **Критичних функціональних заглушок чи розривів у зв’язках не виявлено.**
- **Стартовий бандл і PWA-прекеш:** повністю відповідають цілям після оптимізації v6 (`critical initial path` = **1 476.04 KB raw / 395.41 KB gzip / 333.29 KB brotli**; `vendor-steem`, `vendor-exif`, `Reader`, `HiddenWalletModal`, `changelog`, `OpenDyslexic` винесено в lazy-чанки).
- **Локалізація:** повний паритет між `uk`, `en`, `es`, `ko` (**1 535 / 1 535** ключів за runtime-перевіркою, **0** відсутніх ключів, **0** розбіжностей плейсхолдерів `{var}`, **0** жорстко прописаних кириличних рядків у `.tsx`).
- **Виявлені реальні пункти для подальшого поліпшення:** переважно гігієна коду (типізація `any`, 9 `react-hooks/exhaustive-deps`, 4 невикористовувані runtime-залежності у `package.json`, 44 файли > 400 LOC, кілька великих `*Props` інтерфейсів, залишкові `console.log`, оновлення 4 застарілих скриптів у `./fix_test_patcn/` та дрібні UX-пробіли онбордингу/кешу).

---

## 2. Результати запуску готових скриптів та перевірок

| Скрипт / Команда | Статус | Ключовий результат |
| :--- | :---: | :--- |
| `npm run check:tauri` | ✅ OK | Усі 6 Rust-крейтів і 6 npm-пакетів Tauri узгоджені |
| `npm run build` (`tsc && vite build`) | ✅ OK | Успішна production-збірка (`dist/` згенеровано) |
| `npm run lint` (`eslint .`) | ✅ OK | `0` errors, `911` warnings |
| `npm run test` (`vitest run`) | ✅ OK | `12/12` файлів, `73/73` тестів пройдено (`18.24s`) |
| `npm audit --omit=dev` | ✅ OK | `0` вразливостей |
| `fix_test_patcn/measure_bundle.mjs --table` | ✅ OK | Змірено `69` асетів, `critical initial` і `lazy` чанки |
| `fix_test_patcn/audit_props.mjs` | ✅ OK | Проаналізовано `152` `*Props` інтерфейси |
| `fix_test_patcn/audit_standards.mjs` | ✅ OK | `388` файлів, `90 132` LOC, стилі, безпека, i18n |
| `fix_test_patcn/audit_refactoring_integrity.ts` | ✅ OK | AST-аудит заглушок, пропсів і split-brain станів |
| `fix_test_patcn/deep_static_audit.ts` | ✅ OK | i18n-паритет, сторі, архівні/невикористовувані модулі |
| `fix_test_patcn/audit_plans_and_debt.mjs` | ✅ OK | Перевірка чеклістів `roadmap_v2/` та планів |
| `fix_test_patcn/audit_onboarding_deep.mjs` | ✅ OK | Аудит `OnboardingTourOverlay` та `data-tour` |
| `fix_test_patcn/audit_cache_paths_deep.mjs` | ✅ OK | Карта `localStorage`, IndexedDB, Rust/Tauri шляхів |
| `fix_test_patcn/audit_verify_bugs.ts` | ✅ OK | Round-trip тести `editorSync` (частково має застарілий inline-симулятор списку) |
| `fix_test_patcn/roadmap_v6_bundle_pwa_and_props/static_deps_audit.mjs` | ✅ OK | Залежності `package.json` та неімпортовані файли |
| `fix_test_patcn/audit_deep_wiring.ts` | ⚠️ Застарілий | Падає: відсутній `fix_test_patcn/App.tsx.pre_stage_a.bak` |
| `fix_test_patcn/audit_remaining_checks.ts` | ⚠️ Застарілий | Падає: `src/hooks/useAppWorkspaceSuite.ts` уже видалено під час рефакторингу |
| `fix_test_patcn/audit_localization.ts` | ⚠️ Застарілий | Падає: очікує старий формат іменованого експорту `translations.uk` |
| `fix_test_patcn/audit_editor_mechanics.ts` | ⚠️ Застарілий | Падає: `wysiwygOffsetMapper.ts` більше не експортує `getPlainTextOffset` |

---

## 3. Аудит зв’язків системи, станів та пропсів

### 3.1. Пряма перевірка AST-зв’язків (Modal Bridges і ключові контейнери)

| Компонент / Міст | Пропсів в інтерфейсі | Пропущені обов’язкові | Пропущені опціональні | Зайві |
| :--- | ---: | :---: | :---: | :---: |
| `UnlockPinModal` (`CoreModalBridges.tsx`) | 7 | 0 | 0 | 0 |
| `KeysModal` (`CoreModalBridges.tsx`) | 30 | 0 | 0 | 0 |
| `PublishModal` (`CoreModalBridges.tsx`) | 57 | 0 | 0 | 0 |
| `SettingsModal` (`CoreModalBridges.tsx`) | 69 | 0 | 0 | 0 |
| `PwaFloatingBanner` (`CoreModalBridges.tsx`) | 3 | 0 | 0 | 0 |
| `TemplatesModal` (`ContentModalBridges.tsx`) | 15 | 0 | 0 | 0 |
| `SplitPostModal` (`ContentModalBridges.tsx`) | 7 | 0 | `wordsCount` (безпечно береться з `useEditorStore`) | 0 |
| `DraftsModal` (`ContentModalBridges.tsx`) | 25 | 0 | 0 | 0 |
| `MentionsModal` (`ContentModalBridges.tsx`) | 11 | 0 | 0 | 0 |
| `QueueModal` (`ContentModalBridges.tsx`) | 11 | 0 | 0 | 0 |
| `TableImportModal` (`ContentModalBridges.tsx`) | 8 | 0 | 0 | 0 |
| `VideoEmbedModal` (`ContentModalBridges.tsx`) | 5 | 0 | 0 | 0 |
| `TagPresetsModal` (`UtilityModalBridges.tsx`) | 9 | 0 | 0 | 0 |
| `TagGroupsModal` (`UtilityModalBridges.tsx`) | 10 | 0 | 0 | 0 |
| `QuickStyleMenu` (`UtilityModalBridges.tsx`) | 21 | 0 | 0 | 0 |
| `AboutModal` (`UtilityModalBridges.tsx`) | 5 | 0 | 0 | 0 |
| `HiddenWalletModal` (`UtilityModalBridges.tsx`) | 8 | 0 | 0 | 0 |
| `SidebarMediaResultsList` (`Sidebar.tsx`) | 36 | 0 | 0 | 0 |
| `SidebarGalleryControlsPanel` (`Sidebar.tsx`) | 48 | 0 | 0 | 0 |
| `HeaderRightActions` (`Header.tsx`) | 44 | 0 | 0 | 0 |
| `WysiwygCanvas` (`EditorPane.tsx`) | 24 | 0 | 0 | 0 |
| `TamedWidget` (`EditorPane.tsx`) | 18 | 0 | 0 | 0 |
| `MiniGalleryStrip` (`EditorPane.tsx`) | 15 | 0 | 0 | 0 |
| `EditorTopBar` (`EditorPane.tsx`) | 32 | 0 | 0 | 0 |
| `PreviewPane` (`EditorScreen.tsx`) | 13 | 0 | 0 | 0 |
| `MobileBottomBar` (`EditorScreen.tsx`) | 18 | 0 | `isMobileLayout` (фолбек на `useDeviceStore`) | 0 |

### 3.2. Перевірка заглушок (`() => {}`), `useWorkspaceServices` та fallback-ів
- У `src/hooks/useWorkspaceServices.ts` усі ключі, на які посилаються модальні мости (`handleAddToQueue`, `handleSplitPost`, `handleExportBackup`, `handleImportBackup`, `handleClearCache`, `extractMentions`, `handlePublish`, `addMention`, `toggleTag`, `addToQueue`), **реально повертаються відповідними хуками** (`usePublishingManager`, `useAppBackup`, `useAppPublishing`, `useSteemQueue`).
- У `EditorScreen.tsx` (`editorPaneProps`) передаються **реальні утиліти** `htmlToMarkdown`, `convertBareImageUrlsToMarkdown`, `isImageAndProxyUrl`, `getMarked` (проблему регресії вставки тексту усунено повністю).
- У `EditorPane.tsx:415` передається `toolsMap={TOOLS_MAP}`, тому fallback `setTableSelectorPos: () => {}` у `src/components/editor/TamedWidget.tsx:108` не активний у штатному режимі, але залишається єдиним прямим no-op у production-коді.
- У `Sidebar.tsx:281-289` усі 6 cached-image обробників (`setCachedFilter`, `toggleCachedSelection`, `selectAllCached`, `clearCachedSelection`, `deleteSingleCachedImage`, `deleteSelectedCachedImages`) реально передаються у `SidebarMediaResultsList`.
- Усі **22 Zustand-стори** у `src/store/` використовуються у production-коді (найменше посилань: `useImageFormatGuardStore` — 1 файл, `useImageOptimizerStore` — 2 файли, `useNodeHealthStore` і `useThemeStore` — по 3 файли). Ознак **split-brain** між локальними `useState` і перевіреними полями `useModalStore` / `useAppUIStore` / `useEditorStore` **не виявлено (`localStateDefs: []`)**.

### 3.3. Залишковий prop-drilling (`audit_props.mjs`)
- Загалом `*Props` інтерфейсів: **`152`**
- Із `>= 20` пропсами: **`21`**
- Із `>= 15` пропсами: **`38`**
- Файлів, що згадують `t:` / `t={t}`: **`130`**
- Найбільші `*Props` інтерфейси:
  1. `EditorPaneProps` — **76** (`src/components/editor/editorPaneTypes.ts`)
  2. `SettingsModalProps` — **69** (`src/components/modals/SettingsModal.tsx`)
  3. `SidebarProps` — **69** (`src/components/sidebar/Sidebar.tsx`)
  4. `PublishModalProps` — **57** (`src/components/modals/PublishModal.tsx`)
  5. `SidebarGalleryControlsPanelProps` — **48** (`src/components/sidebar/SidebarGalleryControlsPanel.tsx`)
  6. `HeaderRightActionsProps` — **44** (`src/components/header/HeaderRightActions.tsx`)
  7. `SidebarMediaResultsListProps` — **36** (`src/components/sidebar/SidebarMediaResultsList.tsx`)
  8. `HeaderDocumentToolsMenusProps` — **34** (`src/components/header/HeaderDocumentToolsMenus.tsx`)
  9. `EditorTopBarProps` — **32** (`src/components/editor/EditorTopBar.tsx`)
  10. `KeysModalProps` — **30** (`src/components/modals/KeysModal.tsx`)

*(Для порівняння: `EditorScreenProps` і `ReaderScreenProps` уже мають лише по **1** пропу `isVisible`.)*

---

## 4. Розмір стартового бандлу та PWA-прекеш

### 4.1. Зведена таблиця (`dist/assets/`, `measure_bundle.mjs`)

| Метрика | Кількість | Raw | Gzip | Brotli | Порівняння з `STAGE_06_REPORT.md` |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **Усі асети (`dist/assets/`)** | 69 | 3 492.60 KB | 1 353.97 KB | 1 228.73 KB | Без регресій (3 492.60 KB raw) |
| **Увесь JS** | 46 | 2 756.47 KB | 800.14 KB | 682.82 KB | Без змін |
| **Увесь CSS** | 1 | 213.71 KB | 30.94 KB | 23.56 KB | Без змін |
| **Усі шрифти** | 22 | 522.42 KB | 522.89 KB | 522.34 KB | Без змін (`OpenDyslexic` не preloaded) |
| **Critical initial path (JS + CSS)** | **13** | **1 476.04 KB** | **395.41 KB** | **333.29 KB** | **0.00 KB регресії** (фінал v6: 1 476.05 KB) |
| **Modulepreload JS** | **12** | **1 262.34 KB** | **364.46 KB** | **309.73 KB** | Чисте розділення vendor/app |

### 4.2. Критичні стартові файли (ТОП)

| Файл | Raw | Gzip | Brotli |
| :--- | ---: | ---: | ---: |
| `index-BbhqJ9bZ.js` | 425.72 KB | 110.78 KB | 89.60 KB |
| `app-shared-pkmmiqyG.js` | 253.85 KB | 76.17 KB | 64.41 KB |
| `index-KwTrjnzG.css` | 213.71 KB | 30.94 KB | 23.56 KB |
| `vendor-react-D0yA8aeP.js` | 212.74 KB | 65.44 KB | 56.53 KB |
| `vendor-motion-Dp7b_YLL.js` | 129.87 KB | 42.34 KB | 37.96 KB |
| `vendor-markdown-CbtQMkt5.js` | 83.83 KB | 27.88 KB | 25.14 KB |
| `app-chrome-C7iAIQFu.js` | 72.29 KB | 14.46 KB | 12.65 KB |
| `vendor-icons-C2YwCEtt.js` | 41.36 KB | 12.61 KB | 10.46 KB |
| `vendor-misc-CGmFWSjp.js` | 30.67 KB | 10.03 KB | 8.79 KB |

*(Найбільші **lazy**-чанки: `vendor-steem` 333.83 KB, `vendor-exif` 131.29 KB, `locale-uk` 113.30 KB, `HiddenWalletModal` 94.30 KB, `locale-ko` 79.36 KB, `locale-es` 76.00 KB, `locale-en` 71.36 KB, `Reader` 69.33 KB, `SettingsModal` 56.52 KB, `PublishModal` 42.96 KB.)*

### 4.3. Що найбільше впливає на `index` і `app-shared` (`bundle_modules_report.json`)
- **`index` (423.5 KB, 123 модулі):** `CachedImagesPanel.tsx` (19.7 KB), `useEditorModeManager.ts` (19.1 KB), `useSteemGallery.ts` (15.8 KB), `useGalleryLayoutMarkup.ts` (15.4 KB), `useReaderBlockchainActions.ts` (15.3 KB), `ImageItem.tsx` (14.7 KB).  
  *Потенціал подальшого полегшення старту:* ледаче підвантаження `CachedImagesPanel` (використовується лише при відкритті вкладки кешованих фото у галереї) та винесення `useReaderBlockchainActions` у чанк `Reader`.
- **`app-shared` (252.7 KB, 87 модулів):** `useThemeAndStyles.ts` (16.0 KB), `WatermarkControlsSection.tsx` (15.1 KB), `editorSync.ts` (15.1 KB), `readerStore.ts` (13.0 KB), `markdownParser.ts` (12.4 KB), `securityService.ts` (12.2 KB).
- **`vendor-motion` (129.9 KB, 285 модулів):** `create-projection-node.mjs` (38.7 KB) + `VisualElementDragControls.mjs` (13.1 KB) — потенціал зменшення, якщо обмежити використання drag/layout-фіч на старті.

### 4.4. Цілісність PWA-прекешу (`dist/precache-manifest.json`)
- Версії синхронізовані: `package.json` (`4.8.21`) === `precache-manifest.json` (`4.8.21`) === `sw.js` (`4.8.21`).
- Файли: `core` = **29**, `fonts` = **12**, `offlineEditor` = **8**, `locales` = по **1** на кожну з 4 мов (`uk`, `en`, `es`, `ko`).
- Відсутніх файлів у прекеші: **`0`**. Відсутніх іконок у `manifest.json`: **`0`**.
- Обов’язкові прапорці: `VideoEmbedModal` у `core` = `true`; `vendor-tauri`, `vendor-steem`, `Reader`, `HiddenWalletModal` у `core` = `false`; `OpenDyslexic` у `fonts` = `false`.

---

## 5. Стандарти коду, ESLint, залежності та безпека

### 5.1. Розподіл ESLint попереджень (`0` помилок, `911` попереджень)
- `@typescript-eslint/no-explicit-any`: **868**
- `@typescript-eslint/no-unused-vars`: **32** (частина — у файлах `fix_test_patcn/test_*.ts`, решта у `src/`: `AccountSelector.tsx`, `useDocReader.ts`, `PreviewPane.tsx`, `AudioPresetsModal.tsx`, `QueueModal.tsx`, `TemplatesModal.tsx`, `useReaderOrchestration.ts`, `useDrafts.ts`, `useImportExport.ts`, `usePublishingManager.ts`, `useReaderBlockchainActions.ts`, `useWorkspaceEditorState.ts`, `useWorkspaceServices.ts`, `keyboardMap.ts`)
- `react-hooks/exhaustive-deps`: **9** (варто перевірити на можливі застарілі замикання):
  - `src/components/gallery/ImageOptimizerModal.tsx:84` (`prefFormat`, `prefMaxDim`, `prefQuality`, `prefSmartAntiBloat`, `prefWatermark`)
  - `src/components/reader/PostRenderer.tsx:80` (`t`)
  - `src/components/reader/inbox/InboxContextModal.tsx:51` (`fetchDiscussion`, `fetchParentContext`, `target`)
  - `src/hooks/editor/formatting/useCursorInsertionActions.ts:140` (`recordBeforeMutation`)
  - `src/hooks/reader/useReaderInbox.ts:399, 429, 463` (`fetchInbox`, `setShowInbox`)
  - `src/hooks/reader/useReaderOrchestration.ts:260` (`curationHook`, `feedHook`, `inboxHook`)
  - `src/hooks/useVisualViewport.ts:175` (`store`)
- `react-refresh/only-export-components`: **2** (`src/components/modals/ModalSuspenseBoundary.tsx:98, 100`)

### 5.2. Метрики якості та дотримання `AGENTS.md` (`audit_standards.mjs`)
- **Чистота стилів та безпеки — відмінно:**
  - `rawPaletteClasses`: **0**
  - `bg-white`: **0**
  - `window.open`: **0**
  - `window.alert/confirm/prompt`: **0** (попереднє порушення у `ReaderFeedPostCard.tsx` усунено)
  - `eval` / `new Function`: **0**
  - `emptyCatch`: **0**
  - `hardcodedSecretHints`: **0**
  - `imgMissingAlt`: **0** (`15/15` зображень із `alt`)
  - `hardcodedCyrillicInTsx`: **0**, `langBinaryTernary`: **0**, `tFallbackInline`: **0**
- **Показники, на які варто звернути увагу:**
  - Файлів `> 400 LOC`: **44** (зросло з `39` у попередньому звіті). Найбільші: `useEditorModeManager.ts` (699), `activeWalletService.ts` (673), `activeVaultService.ts` (661), `useSteemGallery.ts` (578), `useReaderBlockchainActions.ts` (571), `formatUtils.ts` (558), `HiddenWalletModal.tsx` (547), `readerStore.ts` (534), `CachedImagesPanel.tsx` (530), `HiddenWalletGate.tsx` (528).
  - `console.log` у `src/`: **10** (знизилось із `30`; залишились у `usePwaAndNotifications.ts` ×2, `SoundSynthEngine.ts` ×1, `nativeService.ts` ×5, `lib/steem.ts` ×2).
  - `@ts-ignore` у `src/`: **4** (`useSteemQueue.ts:143, 153`, `fileSaver.ts:209, 211`).
  - `!important`: **25** (перевірити, чи не перетинаються з темами).
  - `div`/`span` із `onClick`: **20** (доступність клавіатури — `OnboardingTourOverlay.tsx` ×5, `CommentItem.tsx` ×2, `ReaderCurationPostCard.tsx` ×2 тощо).
  - `dangerouslySetInnerHTML`: **10** (усі в reader/styles — переконатись, що кожен шлях проходить через `DOMPurify`/`sanitizeHtmlSafe`).

### 5.3. Невикористовувані залежності та barrel-файли (`static_deps_audit.mjs`)
- **4 невикористовувані прямим імпортом runtime-залежності у `package.json`:**
  - `@tailwindcss/typography` (може підключатись через CSS `@plugin` — перевірити перед видаленням)
  - `@tauri-apps/plugin-os` (потрібен нативному плагіну Tauri / може бути зайвим у JS)
  - `@tauri-apps/plugin-shell` (аналогічно)
  - `long` (ймовірно транзитивна залежність `@blazeapps/dsteem`)
- **5 невикористовуваних barrel-файлів (`index.ts`):**
  - `src/components/audio/index.ts`
  - `src/components/docReader/index.ts`
  - `src/components/modals/index.ts`
  - `src/services/audio/index.ts`
  - `src/types/index.ts`

### 5.4. Стан `localStorage`
- **Дублювання записів між різними файлами (`multi-file writers`):** **0** (чисто).
- **7 ключів, які мають `getItem` без прямого `setItem` рядковим літералом:** усі перевірено через `grep` — 6 пишуться/управляються через експортовані константи (`steem_reader_config_v1`, `steem_lang`, `steem_cached_curation_posts`, `steem_pixabay_key`, `steem_unsplash_access_key`, `steem_onboarding_state_v1`). **1 legacy-ключ читання без запису:** `steem_save_pexels_unencrypted` (`src/components/modals/KeysModal.tsx:66`, міграція/зворотна сумісність із новим `steem_pexels_unencrypted`).

---

## 6. Локалізація та текстовий аудит (`deep_static_audit.ts`)

- **Паритет словників:** `uk`: **1 535**, `en`: **1 535**, `es`: **1 535**, `ko`: **1 535** (`missing: 0`, `extra: 0`). *(Чому `audit_standards.mjs` показує `1537` — його regex захоплює 2 допоміжні ключі поза об’єктом `translations`.)*
- **Невідповідності плейсхолдерів `{var}`:** **0**.
- **Відсутні `t('...')` ключі у `uk.ts`:** **0**.
- **Потенційно невикористовувані ключі:** **86** (здебільшого динамічно формовані ключі пресетів звуку `audioPreset_*_name` / `_desc`, а також кілька базових полів на кшталт `nativeName`, `flag`, `words`, `chars`).
- **Термінологічна однорідність у `uk.ts`:**
  - `«стрічк*»` vs `«фід*»`: **21 vs 0** (відмінно).
  - `«прев’ю»` vs `«превью»`: **10 vs 0** (відмінно).
  - `«PIN»` vs `«ПІН»`: **30 vs 1** (лише 1 неузгодження, варто уніфікувати).
- **23 кандидати у `hardcodedFindings`:** переважно технічні назви брендів/плейсхолдерів (`SteemEditor`, `Pixabay`, `Unsplash`, `STEEM`, `SBD`, `steemusername`, приклади URL, символи `Аа Ґґ Її Aa`, Markdown-шаблони таблиць) — **критичних порушень i18n немає**.

---

## 7. Механіка редактора, Onboarding та кеш/Tauri (звірка з попереднім аудитом)

- **Вже виправлено (підтверджено живим кодом):**
  - `useWysiwygListToggle.ts:280`: використовується суворе **`<`** (`range.startOffset < count`) — дефект вибору попереднього рядка при створенні списку після `<br>` **виправлено**.
  - `task_list` (`- [ ]` / `- [x]`): зберігає `<input type="checkbox">` під час round-trip (`unstable2: false`).
  - Вкладені списки (`nested_ul_in_li`, `ol_with_nested_ol`): коректно зберігають відступи при round-trip.
  - `src-tauri/src/lib.rs`: прапорці `audit_cache_paths_deep.mjs` підтверджують наявність перевірок Windows AppData, macOS Library/Caches, `app_data_dir`, `app_config_dir`, `temp_dir`, `imageCacheDb` та нативного очищення WebView.
- **Ще залишається відкритим:**
  1. `para_then_br_then_list` (`Intro<br>- item 1<br>- item 2`): єдиний **нестабільний round-trip** (`unstable2: true` — на 1-му проході додає `\n`, на 2-му `\n\n`).
  2. `ul_with_empty_li_br`: порожній `<li><br></li>` серіалізується як `- ` (з хвостовим пробілом).
  3. `wysiwygOffsetMapper.ts`: зсуви `12` і `13` на порожньому абзаці повертають однаковий `{ node: P, offset: 0 }`.
  4. `OnboardingTourOverlay.tsx`: `autoStartDisabled: true`, відсутнє автоперемикання на `reader`, авто-відкриття мобільного сайдбару/меню/налаштувань та `scrollIntoView`.
  5. `audit_cache_paths_deep.mjs`: `rustChecksWebkitSubdirsDeeperThan2: false`, `56` ключів `localStorage` не входять у `cacheManagerService.ts` (більшість — налаштування користувача, але варто переглянути службові кеші на кшталт `steem_cached_curation_posts`, `steem_cached_posts`, `steem_pwa_banner_dismissed`).
  6. `DOC_READER_ACTION_PLAN.md`: **15/15** чекбоксів не відмічено, хоча `src/components/docReader/*` уже реалізовано.

---

## 8. Пріоритезовані рекомендації

1. **Низький ризик, швидкий ефект (якість і стабільність):**
   - Переглянути **9** попереджень `react-hooks/exhaustive-deps` (особливо `useReaderInbox.ts`, `InboxContextModal.tsx`, `useReaderOrchestration.ts`, `useVisualViewport.ts`, `ImageOptimizerModal.tsx`).
   - Прибрати або замінити на `_` **19** невикористовуваних змінних/імпортів у `src/` та замінити залишкові **10** `console.log` і **4** `@ts-ignore`.
   - Замінити `setTableSelectorPos: () => {}` у `TamedWidget.tsx:108` або зробити проп опціональним.
2. **Подальше зменшення стартового бандлу:**
   - Зробити `CachedImagesPanel` ледачим (lazy import) та перевірити, чому `useReaderBlockchainActions.ts` (15.3 KB) потрапляє в `index` замість `Reader`.
   - Поступово зменшити кількість пропсів у `EditorPaneProps` (76), `SettingsModalProps` (69) та `SidebarProps` (69) через прямі Zustand-селектори.
3. **Гігієна тестових і діагностичних скриптів:**
   - Оновити або заархівувати 4 застарілі скрипти (`audit_deep_wiring.ts`, `audit_remaining_checks.ts`, `audit_localization.ts`, `audit_editor_mechanics.ts`) та оновити inline-симулятор у `audit_verify_bugs.ts`, щоб він імпортував реальний `useWysiwygListToggle.ts`.
   - Синхронізувати чекбокси у `fix_test_patcn/DOC_READER_ACTION_PLAN.md`.
4. **Дрібні поліпшення редактора та онбордингу:**
   - Додати стабільність round-trip для `Intro<br>- item 1<br>- item 2` і очистити хвостовий пробіл для порожнього `<li><br></li>`.
   - За потреби — додати `scrollIntoView` та авто-відкриття вкладок/меню для мобільних кроків у `OnboardingTourOverlay.tsx`.
   - Перевірити ручний сценарій Lighthouse / Offline PWA у реальному Chromium (контейнер не має інтерактивного GUI).
