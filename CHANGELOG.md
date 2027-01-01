# Changelog
## [2027-01-01] - Version 4.8.22 (ultrasteemeditor/4.8.22)
### Added & Improved
- **Release Updates**: Cross-platform release synchronization and system improvements.

## [2026-12-30] - Version 4.8.21 (ultrasteemeditor/4.8.21)
### Added & Improved
- **Release Updates**: Fixed Vite dependency pre-bundling scan, dev Service Worker request storm, caret & scroll position preservation on reload, and modal tab lazy-loading with pointer-down preloading.

## [2026-12-29] - Version 4.8.20 (ultrasteemeditor/4.8.20)
### Added & Improved
- **Release Updates**: Optimized modal opening and responsiveness: isolated per-modal Suspense boundaries with spinner fallback, cached loaders with idle and hover/focus preloading, deferred non-blocking cache size scanning in SettingsModal, reduced BaseModal reflow/exit delay, memoized AppModals, and switched floating overlays to backdrop-blur-dynamic.

## [2026-12-21] - Version 4.8.19 (ultrasteemeditor/4.8.19)
### Added & Improved
- **Release Updates**: Disabled browser/Google Autofill, Password Manager prompts, and remote spellcheck across forms and editors; removed unused @google/genai package and external api.allorigins.win CORS proxy fallbacks; cleaned service worker.

## [2026-12-04] - Version 4.8.18 (ultrasteemeditor/4.8.18)
### Added & Improved
- **Release Updates**: Unified fixed Android package ID (com.ultraeditor.desktop) and ultraeditor internal naming, upgraded Tauri npm packages & Rust crates to 2.13.0 (plugins 2.4-2.9), restored header/settings language switcher with device auto-detection, and tightened wallet Keychain consent and system passcode gate.

## [2026-11-29] - Version 4.8.17 (ultrasteemeditor/4.8.17)
### Added & Improved
- **Release Updates**: Cross-platform release synchronization and system improvements.

## [2026-11-25] - Version 4.8.16 (ultrasteemeditor/4.8.16)
### Added & Improved
- **Release Updates**: Android SAF least-privilege permissions, decoupled local gallery deletion from image cache, and gallery date sorting.

## [2026-11-21] - Version 4.8.15 (ultrasteemeditor/4.8.15)
### Added & Improved
- **Release Updates**: Unified IndexedDB image cache & filename binding, Cached Images Gallery tab, categorized Cache Manager with Tauri/Neutralino Linux directory cleanup, and org.ultraeditor.neutralino ID/Linux export fix.

## [2026-11-20] - Version 4.8.14 (ultrasteemeditor/4.8.14)
### Added & Improved
- **Release Updates**: Isolated IndexedDB Reader tag cache, strict multi-tag Favorites Core filtering, sequential tag loading, cached tag group switcher, slow-internet RPC settings, smart Reader Settings exit, and edit mode title preservation.

## [2026-11-19] - Version 4.8.13 (ultrasteemeditor/4.8.13)
### Added & Improved
- **Мобільна галерея та міні-галерея**: Бічна панель і смужка міні-галереї за замовчуванням закриті при старті на мобільних пристроях; автоматичне відкриття міні-галереї відбувається лише на мобільних після пакетного завантаження кількох зображень (`> 1`), без дублювання поруч із відкритою панеллю на ПК.
- **Онбординг і керування акаунтами (Keychain / Vault)**: Одноразовий показ вікна нікнейму (до першого закриття або наявності акаунта у Vault/Keychain), коректна робота введеного нікнейму для Vault на мобільних, можливість перемикання на вкладку Keychain навіть без акаунтів, видалення будь-якого (включно з останнім) акаунта Keychain, кнопка `+ Keychain` для рядків Vault та усунення витоку Vault-користувача у список Keychain.
- **Глобальний режим продуктивності та Low-GPU режим**: Централізоване керування через `usePerformanceStore` із інтеграцією в `<MotionConfig reducedMotion>`, адаптацією затримок статистики, Live Preview, опитування сповіщень та плавної прокрутки; додано опцію низького навантаження на GPU (`.low-gpu-mode`) для Linux WebKitGTK та Android WebView, а також виправлено підпис перемикача продуктивності у вікні ключів.

## [2026-11-18] - Version 4.8.12 (ultrasteemeditor/4.8.12)
### Added & Improved
- **Мобільний перегляд коду та зображень у Reader**: Автоматичний перенос рядкового коду, горизонтальна прокрутка та ручне/автоматичне згортання великих блоків `<pre>` на мобільних пристроях; зняття проксі-префіксів (`steemitimages.com`, `hive.blog`, `ecency.com`) для точного копіювання повних URL і назв зображень у галереї та лайтбоксі.
- **Стабілізація Inbox та відповідей**: Усунуто зникнення блоків відповідей після надсилання, виправлено невідповідність параметрів `fetchInbox`, стабілізовано стан прихованих повідомлень із можливістю їх відновлення.
- **Метадані редагування опублікованих дописів (`editingPermlink`)**: Збереження permlink та оригінальних метаданих під час редагування і збереження в чернетки; чітке скидання режиму редагування після публікації, черги чи створення нового допису; подія автооновлення заголовка з першого рядка для нових дописів з підтримкою блокування permlink та ручного редагування видимої назви в PublishModal.
- **Пагінація, пакетне завантаження та закріплені дописи в Reader**: Курсорна пагінація дописів (`get_discussions_by_created`), послідовне мульти-тегове завантаження («Ядро вподобань»), постійний кеш закріплених дописів (`pinnedPosts`) та розширений період читання/курування (до 180–365 діб).
- **Виправлення та оптимізація**: Швидкий шлях та стабілізація вставки з буфера на Android, адаптація модалок (PIN та системні діалоги) над екранною клавіатурою, вирівнювання версій Tauri (`~2.12.5`) та оновлення `package-lock.json`.

## [2026-11-14] - Version 4.8.11 (ultrasteemeditor/4.8.11)
### Added & Improved
- **Архітектура та декомпозиція**: модульне розділення `App.tsx` (~1740 → ~330 рядків), винесення `AppWorkspaceHost`, композитних хуків та ізольованих екранів робочого простору.
- **Zustand та стабільність стану**: уніфікація `activeFormats`, `settingsTab` і перемикачів редактора в `useEditorStore`/`useAppUIStore`/`useModalStore`, виправлення ключів `localStorage`.
- **Відновлення функцій після рефакторингу**: меню логотипа (`QuickStyleMenu`), вставка тексту/HTML і зображень у візуальному режимі, кнопка таблиць (`TableSelectorPopup`) та стан міні-галереї.
- **Продуктивність Markdown (`CodeEditor.tsx`)**: усунуто зайві ре-рендери та reflow під час введення на великих документах, розділено таймери тексту й курсора, стабілізовано `handleRef` для коректного набору й виділення тексту протягуванням.

## [2026-11-06] - Version 4.8.10 (ultrasteemeditor/4.8.10)
### Added & Improved
- **Undo/Redo та віджет**: автономна історія `useHistoryStore` (Zustand) із відновленням позиції курсора/виділення та сенсорними кнопками у `TamedWidget`.
- **Стандартизація UI**: уніфікований каркас `BaseModal`, глобальні CSS-токени поверхонь і шарів, виправлення позиціонування поповерів (`AudioControlWidget`, меню інтервалів) та мобільної клавіатури.
- **Глобальна локалізація (i18n)**: синхронізовано 4 мови (`uk`, `en`, `es`, `ko`) у `src/locales/` для редактора, модальних вікон, рідера, Doc Reader та аудіо-пресетів.
- **Doc Reader**: покращено зміст (TOC), панель джерел, меню налаштувань та кешування рендеру.

## [2026-10-28] - Version 4.8.9 (ultrasteemeditor/4.8.9)
### Added & Improved
- **Модульний Steem Reader**: виділено `ReaderFeedView`, `ReaderCurationView`, `ReaderSettingsView`, `PostRenderer`, `CommentItem` та централізовано голосування й коментарі в `useReaderStore`.
- **Галерея та SteemitImages**: оптимізовано пайплайн завантаження зображень із детермінованим мультихеш-прогнозом (`steemImagePrediction`).

## [2026-10-24] - Version 4.8.8 (ultrasteemeditor/4.8.8)
### Added & Improved
- **Steem Reader & Mobile UX**: оптимізація стрічки Reader, збереження стану редагування поста під час broadcast, мобільна нижня панель `ReaderMobileBottomBar` (5 дій + швидкі налаштування), safe-area оверлей інбоксу та покращення `whitelist`/`blacklist`.

## [2026-10-12] - Version 4.8.7 (ultrasteemeditor/4.8.7)
### Added & Improved
- **Мобільний інтерфейс та розмітка**: покращення мобільної взаємодії, відступів і адаптивного масштабування UI.
- **Парсер і форматування**: посилення санітизації та обробки таблиць/цитат, вирівнювання форматування списків між Markdown і візуальним режимом.

## [2026-09-28] - Version 4.8.6 (ultrasteemeditor/4.8.6)
### Added & Improved
- **Release Updates**: Оптимізація режиму читання (Doc Reader): повна ізоляція від фонової реактивності, синхронний зліпковий рендеринг, усунення стрибків скролу та інтелектуальна адаптація звуку під швидкість набору (WPM).

## [2026-09-14] - Version 4.8.5 (ultrasteemeditor/4.8.5)
### Added & Improved
- **Technical Syntax Protection & Caret Safety**: Prevented accidental markdown formatting injection and marker pollution inside HTML tags (`<... >`), markdown table separator rows (`| --- |`), code fences (```` ``` ````), and link URLs.
- **Bidirectional Table & Block Cursor Synchronization**: Enhanced cursor marker preservation across DOM and Markdown transformations to ensure caret positioning remains accurate without losing syntax or dropping characters.
- **Masked Format Parser**: Upgraded markdown delimiter matching with syntax masking to isolate raw formatting marks from URLs and HTML tag attributes.

## [2026-09-14] - Version 4.8.4 (ultrasteemeditor/4.8.4)
### Added & Improved
- Crystal Bell (FM Synthesis) Acoustic Refinement: Integrated master studio dynamics compressor and limiter to prevent high-frequency intermodulation distortion; implemented acoustic register differentiation across octaves (C4–E4 singing bowl resonance, G4–C5 singing bell, D5–C6 crystal chime with airy 2.76x harmonic sparkle) and dynamic FM modulation envelope.
- Organic Water Drops (Liquid Cavitation Model): Replaced mechanical tone sweep with physical dual-formant cavity resonance (1.48x secondary harmonic), non-linear pitch rise with soft bubble detachment tail, and warm 2800 Hz low-pass filtering for soft, organic droplet acoustics.
- Authentic Geiger Counter Radiation Clicks: Replaced tonal oscillation with ultra-short (2.5–3.5 ms) electrostatic ionization discharge micro-spikes and bandpass filtering (4800–6500 Hz) for genuine dry Geiger-Müller counter clicks.
- Master Audio Pipeline Anti-Clipping: Added studio-grade DynamicsCompressorNode to master bus for pristine polyphonic voice summation during rapid typing.
- Cross-Platform Release Synchronization: Synchronized version across package.json, Tauri, Cargo.toml, Service Worker cache, metadata, and application settings.

## [2026-09-03] - Version 4.8.0 (ultrasteemeditor/4.8.0)
### Added & Improved
- **Release Updates**: Оптимізація нижнього відступу редактора на ПК та оновлення залежностей (glob, yaeti/event-target-shim).

## [2026-09-03] - Version 4.7.9 (ultrasteemeditor/4.7.9)
### Added & Improved
- **Release Updates**: Autoscroll Caret Clearance in Native & Desktop Modes, Phishy Block & Span Exit Fixes

## [2026-09-03] - Version 4.7.9 (ultrasteemeditor/4.7.9)
### Added & Improved
- **Autoscroll & Caret Clearance in Native & Desktop Modes**: Resolved issue where text caret was obscured under the bottom widget/toolbar in Tauri (Linux WebKitGTK) and desktop modes. Added `getExactCaretYInTextarea` and dynamic editor bottom spacing clearance ensuring the active typing line remains clearly visible above docked and floating toolbars.
- **Block & Tag Exit**: Clean breakout on Enter from `<div class="phishy|text-blue|text-green">` blocks and active inline formatting tags in both WYSIWYG and Code editors.
- **Cross-Platform Sync**: Synchronized version 4.7.9 across Web, Tauri (`tauri.conf.json`, `Cargo.toml`), and Neutralino (`neutralino.config.json`).
- **Service Worker Cache**: Updated cache bucket to `steem-editor-pro-v4.7.9`.

## [2026-09-03] - Version 4.7.8 (ultrasteemeditor/4.7.8)
### Added & Improved
- **Release Updates**: Cross-platform release synchronization and system improvements.

## [2026-09-02] - Version 4.7.8 (ultrasteemeditor/4.7.8)
### Added & Improved
- **Release Updates**: Cross-platform release synchronization and system improvements.

## [2026-08-28] - Version 4.7.7 (ultrasteemeditor/4.7.7)
### Added & Improved
- **Release Updates**: Виправлення позиціонування віджету та скролінгу під час вставки таблиць.

## [2026-08-28] - Version 4.7.5 (ultrasteemeditor/4.7.5)
### Added & Improved
- **Release Updates**: PWA Cache-First & Instant UI Shell Launch, Offline Asset Strategy & Cross-Platform Version Sync

## [2026-08-25] - Version 4.6.8 (ultrasteemeditor/4.6.8)
### Added & Improved
- **Android & Mobile Viewport Precision**: Enhanced caret positioning and viewport scroll bounding (`scrollCaretIntoView`, `restoreMarkdownCursorAndScroll`, `syncCursorVisualToMarkdown`) to ensure text and active caret always remain fully visible above the floating toolbar widget.
- **Dynamic Widget Sizing Support**: Implemented real-time dynamic bottom offset calculations adjusting directly to customized toolbar icon sizes (`toolbarIconSize`), virtual keyboard states (`isKeyboardOpen`), and safe area insets.
- **Editor Padding & Experience**: Adjusted bottom padding across Markdown and WYSIWYG modes to `pb-44` for seamless document scrolling and barrier-free editing on mobile devices and Android packaging.
- **Visual Editor Guide Placeholders**: Added multilingual informative placeholders for the visual editor (title on first line auto-detection & main body content guidance).
- **Build & Packaging Enhancements**: Updated allowScripts security policy format and enhanced web release archive naming with dynamic semver tagging.
- **Cross-Platform Release Sync**: Synchronized application version to v4.6.8 across Web, Tauri, Neutralino, and Steem blockchain broadcasting metadata.

## [2026-08-24] - Version 4.6.6 (ultrasteemeditor/4.6.6)
### Added & Improved
- **Release Updates**: Cross-platform release synchronization and system improvements.

## [2026-08-22] - Version 4.6.4 (ultrasteemeditor/4.6.4)
### Added & Improved
- **Release Updates**: Cross-platform release synchronization and system improvements.

## [2026-08-22] - Version 4.6.3 (ultrasteemeditor/4.6.3)
### Added & Improved
- **Release Updates**: Integrated unified automated version bump mechanism across all build targets

## [2026-08-22] - Version 4.6.2 (ultrasteemeditor/4.6.2)
### Added & Improved
- **PWA Installation Experience & Guidance**: Added floating promotion banner with direct installation triggers and comprehensive step-by-step PWA setup instructions for iOS Safari, Android Chrome/Edge, and Desktop browsers.
- **Native Desktop & Neutralino Safeguards**: Implemented safe fullscreen guards for Neutralino.js and Tauri runtime environments, preventing webkit HTML5 event interference.
- **Cross-Platform Version Release Sync**: Updated version references across Web app manifests, Tauri, Neutralino, App Agent strings, and Steem metadata to `4.6.2`.

## [2026-08-22] - Version 4.6.1 (ultrasteemeditor/4.6.1)
### Added & Improved
- **Production Cursor Synchronization & Unclosed Tag Stability**: Hardened markdown-to-visual cursor restoration across production builds and WebView environments. Optimized zero-width sentinel tracking and positional distance scoring to seamlessly handle unclosed formatting tags (`**`, `__`, `*`) amidst repetitive blocks.
- **Android Viewport & Floating Toolbar Clearance**: Expanded bottom scrolling padding in mobile visual and code modes to ensure continuous typing visibility without obstruction from the floating formatting widget.
- **Cross-Platform Version Synchronization**: Synchronized application version to `4.6.1` across Web, Tauri, Neutralino, and Steem blockchain broadcasting metadata.

## [2026-08-20] - Version 4.6.0 (ultrasteemeditor/4.6.0)
### Added & Improved
- **Bidirectional Cursor & Spacing Synchronization**: Fixed multi-line formatting offset calculations so that the caret retains its precise line and character position within continuous styled blocks (`**1**`, `**2**`, `**3**`) during Visual ↔ Markdown mode toggles without jumping to the top of the block.
- **Empty Line Integrity & Spacing Stability**: Eliminated geometric blank line multiplication when transitioning between modes while the cursor resides on an empty line.
- **Desktop & Mobile Configuration Sync**: Updated version references across Web, Tauri (`tauri.conf.json`, `Cargo.toml`), Neutralino (`neutralino.config.json`), App Agents, and Application Metadata to `4.6.0` for release readiness.

## [2026-08-20] - Version 4.5.9 (ultrasteemeditor/4.5.9)
### Added & Improved
- **Mobile Formatting Bar Alignment**: Fixed mobile formatting widget position on Android devices to stay firmly visible and accessible above the virtual keyboard and bottom navigation bar without hiding during active typing.
- **Viewport & Keyboard Offset Optimization**: Enhanced visual editor scroll management and responsive keyboard offset handling in fullscreen and standard modes.
- **Editor Bottom Padding Expansion**: Expanded bottom margin during typing to ensure smooth scrolling and avoid content occlusion behind the floating toolbar.
- **Workspace Hygiene**: Cleaned up diagnostic utilities and organized temporary scripts into the dedicated `./fix_test_patcn/` directory.

## [2026-08-14] - Version 4.5.8 (ultrasteemeditor/4.5.8)
### Added
- **Store Import Optimization**: Refactored and optimized state store imports across modules to eliminate inefficient dependencies and ensure clean module coupling.
- **Template Refinements**: Upgraded and streamlined built-in post templates for enhanced markdown structure and readability.
- **Immersive Fullscreen Actions**: Enhanced full-screen rendering, ensuring all dropdowns, modal dialogs, and widget action menus display correctly and remain fully accessible without clipping.
- **Neon Theme Text Highlighting**: Added custom neon text colorization support in visual mode, paired with a dedicated toolbar toggle to enable or disable it on demand.
- **Precise Caret & Spacer Management**: Refined visual editor cursor placement and block spacer generation (around tables, blockquotes, centers, and iframes) to prevent unexpected jumps and ensure smooth, natural typing.
- **Babel & Build Stability**: Configured Vite React plugin with compact optimizations for high-performance builds across large source files.
- **App Identifier Integration**: Updated app agent string and version branding to `ultrasteemeditor/4.5.8` across the app interface, device info panel, and Steem blockchain broadcasting metadata.

### Fixed & Improved
- **Vault PIN & Upload Retry Workflow**: Resolved an issue in native runtime environments (e.g., AppImage / Linux) where canceling or failing PIN authorization froze image uploading. File input references are now automatically cleared, allowing immediate retry.
- **Automatic Account Selection for Gallery Uploads**: When Keychain is absent, the gallery upload manager automatically defaults to the active Vault account without requiring manual dropdown switches.
- **Account Dropdown Styling**: Enhanced account selection dropdowns with clear authentication badges (`🔑 Vault` vs `🛡️ Keychain`) and consistent dark-theme styling.

## [2026-08-10] - Version 4.4.4
### Added
- **Babel Optimization**: Configured Vite React plugin with `babel: { compact: true }` to resolve code generator deoptimization warnings for large files.
- **Agent string**: Changed default App Agent string to `ultrasteemeditor/4.4.4` for proper version tracking on the Steem blockchain.
- **Zip Compression Engine**: Added `fflate` (v0.8.3) for high-performance, ultra-lightweight ZIP archive operations.
- **Modern Metadata Extraction**: Added `exifreader` (v4.38.1) for secure, client-side extraction of camera parameters from uploaded images.
- **Steem Library Upgrade**: Added `@blazeapps/dsteem` (v0.12.2), migrating from the deprecated `dsteem` package for active maintenance and better performance.

### Changed
- **TypeScript Upgrade**: Upgraded TypeScript to version ^7.0.2.
- **React Upgrade**: Updated React and React-DOM to version 19.0.0.

### Removed
- **Unused Zip Library**: Removed `jszip` in favor of `fflate`.
- **Legacy CSS Tools**: Uninstalled `postcss` and `autoprefixer` (no longer strictly needed for Tailwind v4 integration via Vite).
- **Unused Polyfills**: Removed `core-js` dependency to prevent Babel from unintentionally injecting or importing unnecessary polyfills.
- **Unused Dev & Utility Packages**: Uninstalled `babel-plugin-transform-remove-console` and `eslint-plugin-react`.
- **Deprecated Helper Libraries**: Uninstalled legacy/unused helper libraries like `bytebuffer`, old `exif` / `exif-parser` packages, and the deprecated `dsteem` library, reducing overhead in favor of lightweight and modern solutions like `exifreader`.

### Fixed
- **Linter Warnings**: Addressed and removed strict linter override comments (`@typescript-eslint/no-use-before-define`, `react-hooks/set-state-in-effect`) in `Reader.tsx`.

## [2026-08-02] - Version 4.3.9
### Added
- **Customizable Font Size**: Added a new precise font size control in the toolbar settings dropdown.
- **Responsive Typography**: Connected the selected font size directly to the editor's visual output for instantaneous scaling without page reloads.
- **UI Refinement**: Grouped font size presets alongside a numeric input and range slider for maximal control.

## [2026-07-23] - Version 4.3.8
### Added
- **Multi-Threaded Parsing Engine**: Integrated `useEditorWorker` to offload Markdown-to-HTML and HTML-to-Markdown conversions to a dedicated Web Worker. This eliminates UI freezes during large document processing (up to 200k+ lines).
- **Ultra Steem Editor Branding**: Rebranded the application with a new identity, focused on high-performance professional editing.
### Changed
- **Interface Polish**: Optimized `ul`/`li` rendering in the WYSIWYG editor by removing unwanted vertical margins and fixing indentation inconsistencies.
- **Extreme Performance Mode**: Enhanced Performance Mode to completely bypass Framer Motion animations and heavy CSS transitions for a 0ms latency feel.
- **Repository Optimization**: Organized the project root by moving over 50 legacy diagnostic and fix scripts into a structured `/tets_and_fix` directory.
### Fixed
- **Large File Stability**: Improved handling of extremely large documents in the browser cache and local synchronization layers.

## [2026-07-18] - Version 3.9.9 "Quantum"
### Added
- **Gallery Minimization**: Added support for collapsing the gallery view to save space.
- **Dynamic Editor Expansion**: Expanded the text input area on the main screen for a more comfortable editing experience.
### Removed
- **Developer Branding**: Removed specific community/author branding from the application info panel.

## [2026-07-16] - Version 3.8.0
### Added
- **Progressive Web App (PWA) Support**: Added support for installing Steem Editor Pro directly on devices for faster startup times and fully offline-capable operations.
- **Service Worker Caching**: Implemented sw.js to automatically manage local caching of HTML, CSS, fonts, and icons.
- **Unified Install Experience**: Added a conditional PWA Install button in the header and a dedicated PWA Install tab in the settings modal.

## [2026-07-15] - Render Paint Optimizations & Solid Interface Architecture
### Added
- **Zero-Transparency Floating UI**: Eliminated transparency and alpha blending from the primary floating tools widget and its sub-dropdown settings, improving readability and significantly easing browser composting workloads.
- **No-Blur Performance Layout**: Removed backdrop blurs, transition delays, and nested box-shadow effects from main overlays, side menus, and table controls to minimize GPU paint times.
- **Optimized Solid Containers**: Reconfigured the preview panel background and toolbars as completely solid opaque surfaces to optimize sub-pixel layout rendering and eliminate flickering pixels on rapid text input.

## [2026-07-15] - State Integrity & Multi-Mode Auto-Save Reliability
### Added
- **Persistent Editor Mode**: Persisted the active editor mode (`editorMode`) in `localStorage` so users who prefer typing in Markdown Code mode stay in that mode upon reloading or returning to the page.
- **Visual Stale-Flag Protocol**: Introduced an intelligent stale-flag (`steem_visual_html_is_stale`) mechanism that invalidates cached raw HTML whenever the user modifies raw Markdown content in Code mode. This ensures that switching back to Visual mode or refreshing the page correctly translates and loads the fresh edits, completely preventing data loss.
- **Zustand-Cascading Synchronization**: Optimized the reactive state pipeline, ensuring that any asynchronous content changes gracefully cascade through the debounced save engine regardless of the active view pane.

## [2026-07-14] - Performance Optimization & Interface Streamlining
### Added
- **Visual-to-Code Sync Controller**: Replaced the complex Settings gear dropdown menu with a single, highly intuitive **Real-Time Sync Toggle (RefreshCw icon)** on the WYSIWYG toolbar.
- **Two-Tier Synchronization**: 
  - **Real-Time Sync (Active)**: Offers continuous, immediate synchronization of visual changes directly to markdown code.
  - **Background Sync (Inactive/Default)**: Utilizes an optimized, lag-free background debounced sync engine (triggering on save, export, mode switching, or idle timeouts) to guarantee maximum writing performance and smoothness on all devices.
- **Visual State Indicators**: Integrated high-contrast indicators on the toolbar to clearly represent the active mode (**REAL-TIME SYNC** vs **BACKGROUND SYNC**).

### Changed
- **O(1) Spacer Optimization**: Replaced expensive DOM queries (`querySelectorAll`) with high-performance O(1) checks. The editor now uses direct relative traversal (e.g., checking elements under the cursor via `.closest()` and verifying `lastElementChild`) to process formatting updates on the fly without traversing the whole DOM.
- **CSS Containment Geometry**: Added `contain: layout style` properties to all direct block-level children (`p`, `ul`, `ol`, headings `h1-h6`, `blockquote`, `pre`, `table`, `hr`, `img`, `.table-spacer`, `div`, `center`) of the WYSIWYG editor. This isolates each element's geometry, preventing the browser from recalculating the reflow and layout of the entire document while typing within a single block.

## [2026-07-12] - Advanced Scrolling & Editor Comfort
### Fixed
- **Code Editor Scroll Jumping**: Eliminated a bug where the native textarea would automatically scroll to the middle of the screen when typing or navigating via keyboard arrows (especially in Brave and Chrome).
- **Precision Cursor Synchronization**: Completely rewrote the scrolling logic when switching from Code to Visual editor. Instead of centering the parent paragraph (which caused long text blocks to appear scrolled away from the cursor), the editor now mathematically calculates the exact Y-pixel coordinate of the caret and sets the scroll position directly, keeping the exact line perfectly centered.
- **Refined Widget Clearance**: Decreased the bottom margin between the editor and the docked widget to 85px, eliminating the excessive blank strip while keeping a clean 13px gap above the UI.
- **Accurate Visual-to-Markdown Cursor Restoration**: Rebuilt the cursor sync algorithm to calculate exact text wrapping dimensions. The editor now reliably restores the exact vertical scroll coordinate when switching from Visual to Markdown mode, fixing the "under-scrolling" bug.

## [2026-07-10] - GPU & Performance Optimization

### Changed
- **GPU Resource Optimization**: Refactored heavy CSS effects, including conditional `backdrop-blur` and transparency, to dynamically disable/simplify on performance-limited modes. This significantly reduces GPU load and enhances responsiveness on lower-end devices.

## [2026-07-05] - Formatting Quality & WYSIWYG Spacer Comfort

### Added
- **Active Formatting in Widget**: Connected the active format states (Bold, Italic, Strikethrough, Subscript, Superscript, Inline Code, and Color block) to the buttons on the floating widget panel, providing instant visual feedback on active text formatting.
- **Localized WYSIWYG Spacers**: Implemented automatic generation of top and bottom visual placeholders/spacers around complex elements (tables, blocks, blockquotes, lists, etc.) with language-aware guide messages (e.g., Ukrainian: `↵ Початок допису...`, `↵ Кінець допису...`).

### Changed
- **Unified Block/Tag Breakout**: Refined the block container escape mechanism. Pressing Enter at the margins of `BLOCKQUOTE`, headings `H1-H6`, code blocks, or custom aligned elements seamlessly escapes or splits them into standard text paragraphs.
- **Smart Space Trimming on Formatting Exit**: Added a feature that detects trailing/leading spaces inside formatting tags (like `**bold**`, `*italic*`, etc.) when stepping out of them. The system automatically cleans up inner margins and shifts spaces outside the tags to prevent rendering glitches.

### Fixed
- **Code Editor Scroll Jumping**: Fixed an issue where inserting Markdown tables or other custom code-editor presets would scroll the editor container back to the top. The editor now perfectly preserves horizontal and vertical scroll offsets.
- **Enhanced WYSIWYG Spacer Styling**: Improved the visibility, padding, and focus outlines of table spacers in both dark and light modes.


## [2026-06-18] - Hybrid WYSIWYG Engine & Steem Reader Integration

### Added
- **Hybrid WYSIWYG Editor**: Built a custom, lightweight visual rich-text editor from scratch using a hybrid contenteditable model. Instead of bloated third-party modules, it compiles, synchronizes, and cleans HTML/Markdown instantly in two-way real-time.
- **Steem Reader Module**: Integrated an in-app reader interface to directly browse and read Steem posts/feeds. Features built-in DOM sanitization, clean typographic rendering, and smooth device-optimized layouts.
- **Visual Table & Layout Controls**: Added dedicated visual controls inside WYSIWYG to easily insert and manipulate tables, alignments, and custom layout dividers.

### Changed
- **Optimized Synchronizer**: Rewrote the HTML-to-Markdown parser for seamless transition between raw Markdown and rich-text editing, guaranteeing no loss of formatting metadata or special CSS styles.


## [2026-05-29] - Visual Polish & UI Responsiveness

### Added
- **UI Feedback**: Added active state indicators to tool controls for immediate user feedback.

### Fixed
- **Portrait Mode Layout**: Restructured tool panels to prevent UI element overlapping on smaller screens/portrait mode.
- **Button Feedback**: Fixed missing click feedback on secondary tool panel buttons.

## [2026-05-24] - Universal Markdown Export & Formatting

### Added
- **Universal Markdown Export**: Drafts are now exported as a ZIP archive of individual `.md` files. This ensures your data is readable by any text editor.
- **Smart Table Padding**: Added an engine that automatically manages whitespace around Markdown tables. No more broken tables in Steemit or other readers!
- **Enhanced Single Post Export**: Exporting the current work field now intelligently includes the title as an H1 heading and tags as structured metadata.
- **ZIP Restore Support**: Restoring backups now supports both legacy JSON and new Markdown ZIP formats.

### Changed
- **Pure Markdown Workflow**: Removed complex JSON-only backups to prioritize portability and readability.

## [2026-05-22] - Curation Logging & Stability

### Added
- **Vote Logging System**: New feature in Curation mode to record all upvotes (posts and comments) with permlinks, author nicknames, and weights.
- **Log Management**: Added "Clear" and "Export MD" buttons to the curation settings.
- **Export to Markdown**: Ability to download a professional `.md` report of curation activities.
- **Persistent Storage**: Data is stored in `LocalStorage`, surviving page reloads and tag changes.

### Fixed
- **Controlled Components Warnings**: Fixed multiple React "changing uncontrolled input to controlled" warnings by ensuring values are never `undefined` (using `|| ""`).
- **Optimistic UI for Curation**: Fixed a bug where voting in curation mode didn't update the local UI state of listed items.
- **Vote Logging Accuracy**: Improved identification of "Post" vs "Comment" in logs.
- **Batch Voting for Comments**: Ensured comments are properly processed and reflected in UI after voting.
