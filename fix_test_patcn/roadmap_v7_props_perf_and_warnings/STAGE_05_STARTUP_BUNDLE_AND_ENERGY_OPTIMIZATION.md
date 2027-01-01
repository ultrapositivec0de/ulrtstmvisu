# Етап 05 — Оптимізація стартового бандлу та зменшення фонового навантаження

## Мета
Зменшити розмір критичного стартового JS-шляху (`critical initial path` наразі `1 476.04 KB raw` / `395.41 KB gzip` / `333.29 KB brotli`), прибравши модулі, які не потрібні на першому кадрі редактора. Менший стартовий парсинг JS прискорює запуск на мобільних пристроях та знижує пікове енерговикористання CPU при відкритті застосунку.

## Поточні вузькі місця (`bundle_modules_report.json`)
- **`index` (`425.72 KB` raw / `110.78 KB` gzip):**
  - `src/components/gallery/CachedImagesPanel.tsx` (`19.7 KB`) — завантажується статично через `SidebarMediaResultsList.tsx`, хоча панель потрібна лише на вкладці кешованих зображень.
  - `src/hooks/useReaderBlockchainActions.ts` (`15.3 KB`) — підключається у `useWorkspaceServices.ts:8` і потрапляє у стартовий `index`, хоча обслуговує переважно сценарії `Reader` (голосування, коментування, видалення, профіль).
  - `useEditorModeManager.ts` (`19.1 KB`), `useSteemGallery.ts` (`15.8 KB`), `useGalleryLayoutMarkup.ts` (`15.4 KB`), `ImageItem.tsx` (`14.7 KB`).
- **`app-shared` (`253.85 KB` raw / `76.17 KB` gzip):**
  - `src/components/gallery/WatermarkControlsSection.tsx` (`15.1 KB`) — перевірити, чи не потрапляє в `app-shared` через спільне використання між панеллю сайдбару та модалками галереї.
- **`vendor-motion` (`129.87 KB` raw / `42.34 KB` gzip):**
  - `create-projection-node.mjs` (`38.7 KB`) та `VisualElementDragControls.mjs` (`13.1 KB`) — входять до стартового завантаження.

## Конкретні завдання

### 1. Ледаче завантаження `CachedImagesPanel`
1. У `src/components/sidebar/SidebarMediaResultsList.tsx:7` винести типи `CachedImageFilter` і `CachedImageSortOrder` в окремий легкий файл типів (наприклад, `src/components/gallery/cachedImagesTypes.ts`), щоб `Sidebar.tsx` та `useSteemGallery.ts` не тягнули компонент `CachedImagesPanel` заради типів.
2. Замінити статичний імпорт `CachedImagesPanel` на `React.lazy(...)` + `<Suspense>` (рендериться лише коли користувач відкриває вкладку кешованих зображень у галереї).
3. Переконатись, що офлайн-робота редактора не страждає: за потреби додати `CachedImagesPanel` до групи `offlineEditor` у `vite.config.ts` (або залишити lazy з фоновим прелоадом, який поважає `shouldSkipBackgroundPreload()`).

### 2. Винесення `useReaderBlockchainActions` зі стартового `index`
1. Проаналізувати, які функції з `useReaderBlockchainActions` реально потрібні на старті в `EditorScreen` vs виключно у `ReaderScreen`.
2. Відокремити код, специфічний для `Reader` (голосування, коментарі, профілі, логування кураторства), і монтувати його всередині `ReaderScreen` / `Reader` lazy-межі, щоб `index` не містив `15.3 KB` логіки читалки на першому кадрі.
3. Перевірити, що редактор при натисканні «Редагувати пост» із `Reader` або сповіщень продовжує коректно передавати дані в `EditorScreen` через `useAppUIStore` / `useEditorStore` / `ReaderActionsContext`.

### 3. Аудит `vendor-motion` та `app-shared`
1. Перевірити місця, де у стартовому бандлі імпортується повний `motion` (`framer-motion`) замість легких `LazyMotion` / `m` із `domAnimation` (щоб не тягнути `create-projection-node` та drag-контроли, якщо вони не потрібні на першому екрані).
2. Перевірити `WatermarkControlsSection.tsx` (`15.1 KB`) — чи потрібен він одразу при відкритті сторінки, чи може підвантажуватися разом із розгорнутими налаштуваннями галереї або `ImageOptimizerModal`.
3. Перевірити, чи `vendor-steem`, `vendor-exif`, `Reader`, `HiddenWalletModal`, `changelog`, `OpenDyslexic` і надалі **не потрапляють** у `modulepreload` та `core`-прекеш.
4. Перевірити, що модулі для **Tauri** (`vendor-tauri`) залишаються поза `core` веб-прекешу, але безпроблемно підключаються в нативній збірці Tauri.

### 4. Розбиття найбільших модулів (> 400 LOC) без штучного дроблення
Зфокусуватись лише на модулях, які впливають на розмір старту або часто змінюються (із `44` файлів `> 400 LOC`):
- `src/components/gallery/CachedImagesPanel.tsx` (530 LOC) — відділити типи, картку та панель масових дій.
- `src/hooks/useEditorModeManager.ts` (699 LOC) — перевірити можливість відокремлення допоміжних чистих функцій перетворення режимів.
- `src/hooks/useSteemGallery.ts` (578 LOC) — відділити стан/сортування кешованої галереї від завантаження зовнішніх фото.
Не дробити штучно зв’язані криптографічні або транзакційні модулі (`activeVaultService.ts`, `activeWalletService.ts`) та плоскі довідники (`src/locales/*.ts`, `changelog.ts`).

### 5. Перевірка PWA-прекешу та `sw.js`
- Після зміни чанків переконатись, що `vite.config.ts` (`createSwPrecachePlugin`) коректно формує `dist/precache-manifest.json`, усі посилання фізично існують у `dist/`, а версії у `package.json`, `precache-manifest.json` та `sw.js` збігаються.

## Критерії приймання
- `index-*.js` зменшено щонайменше на `~30–40 KB` raw (або більше при оптимізації `vendor-motion`).
- `critical initial path` (gzip та brotli) нижчий за поточні `395.41 KB gz` / `333.29 KB br`.
- У `dist/precache-manifest.json`: `missing: 0`, `vendor-steem`/`Reader`/`HiddenWalletModal`/`vendor-tauri`/`OpenDyslexic` відсутні у `core`.
- `npm run check` та `npm run check:tauri` проходять без помилок.

## Перевірка
1. `ANALYZE=true npm run build`
2. `node fix_test_patcn/measure_bundle.mjs --table`
3. `npm run test`
4. `npm run lint`
5. `npm run check:tauri`
