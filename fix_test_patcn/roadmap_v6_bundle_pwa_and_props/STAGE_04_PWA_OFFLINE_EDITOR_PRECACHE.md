# Етап 4: PWA-прекеш і повний офлайн-режим редактора

## Мета
Гарантувати, що після встановлення PWA (навіть якщо інтернет зник одразу після інсталяції і користувач ще жодного разу не відкривав другорядні вікна) **повний цикл роботи редактора офлайн** працює без збоїв: написання та форматування допису, чернетки, шаблони, імпорт/експорт (включно з ZIP через `fflate`), планування в чергу, теги, згадки, розбивка допису, таблиці й відео-ембеди.

## Поточний стан
- `public/sw.js` на `install` прекешує лише 5 файлів: `./`, `./index.html`, `./manifest.json`, `./favicon.png`, `./icon-192.png`.
- Хешовані файли `/assets/*` кешуються ліниво (`Cache-First`) тільки після першого реального запиту.
- У `scripts/build-neu.js` при копіюванні `dist/` у Neutralino файли `sw.js`, `manifest.json`, `sw-*`, `workbox-*` автоматично видаляються — цю сумісність потрібно зберегти.

## Перелік модулів, які ОБОВ’ЯЗКОВО мають кешуватися для офлайн-роботи редактора
1. **Ядро інтерфейсу та редактора:**
   - `index.html`, `manifest.json`, іконки, `index-*.css`, `rolldown-runtime-*.js`, `index-*.js`, `vendor-react-*.js`, `vendor-markdown-*.js`, `vendor-icons-*.js`, `vendor-motion-*.js`, `app-chrome-*.js`, `app-services-*.js`, `editorWorker-*.js`.
   - Основні системні шрифти з `src/styles/fonts.css` (`Inter` та `JetBrains Mono` cyrillic/latin subsets — не тягнути на старт важкі опційні accessibility-шрифти без потреби, або кешувати їх за вибором).
2. **Локаль користувача:**
   - Поточна активна мова (`locale-uk` / `locale-en` / `locale-es` / `locale-ko`) + резервна `locale-uk` (або та, що активна в момент встановлення PWA — визначити стратегію так, щоб не качати одразу всі 4, але активна була 100% у кеші).
3. **Робота з чернетками, шаблонами та плануванням:**
   - `DraftsModal` (перегляд, пошук, відкриття, перемикання статусу, видалення чернеток).
   - `TemplatesModal` (шаблони дописів).
   - `QueueModal` (перегляд черги, планування на дату/час, редагування, видалення, відкладення — публікація піде при появі мережі).
4. **Імпорт / експорт та бекапи:**
   - `vendor-fflate-*.js` (ZIP-архівація/розпаковка чернеток і пакетних бекапів у `useImportExport.ts`, `batchSettingsBackupService.ts`, `batchSettingsBackupParser.ts`).
   - Логіка `SettingsBatchBackupSection` / `SettingsModal` (щоб можна було експортувати/імпортувати налаштування та дані без мережі).
5. **Інструменти написання й підготовки допису:**
   - `TagGroupsModal`, `TagPresetsModal`, `MentionsModal`, `SplitPostModal`, `TableImportModal`, `VideoEmbedModal`, `QuickStyleMenu`, `UnlockPinModal`, `PwaInstructionsModal`.
   - Якщо `codeSplitting` з Етапу 2 об’єднав їх у `modals-editor-core` + `modals-utility`, достатньо прекешувати ці 2 чанки + `vendor-fflate`.
6. **Що НЕ прекешувати примусово при встановленні PWA (залишити on-demand):**
   - `Reader` і його підвкладки (потрібен інтернет для стрічки, окрім уже закешованих даних).
   - `HiddenWalletModal` (великий чанк, фінансові операції потребують мережі).
   - `vendor-tauri` (у веб/PWA не використовується ніколи).
   - `vendor-exif` (якщо не обрано примусовий офлайн-режим фото — або докешувати на idle після інсталяції за окремою опцією).
   - `AudioPresetsModal` та `presets-*.js` (опційний звук друку — можна докешувати лише якщо користувач увімкнув звуки).
   - `AboutModal` та `changelog`.

## Задачі
1. **Генератор прекеш-маніфесту під час збірки (без сторонніх важких залежностей)**
   - Додати невеликий Vite-плагін (у `vite.config.ts`) або post-build скрипт `scripts/inject-sw-precache.mjs`, який після `vite build` сканує `dist/index.html` і `dist/assets/` та формує типізований/JSON список URL у `dist/sw.js` (через плейсхолдер `__PRECACHE_MANIFEST__` або окремий `dist/precache-manifest.json`, який читає `sw.js`).
   - Автоматично включати до **CORE-прекешу** (`install`): оболонку + `modulepreload`-скрипти + стилі + `editorWorker` + `modals-editor-core` + `modals-utility` + `vendor-fflate` + `SettingsModal` + `Inter`/`JetBrains Mono` subsets.
   - Окремо формувати список **OFFLINE-OPTIONAL** (наприклад, `locale-*.js` — щоб SW за запитом клієнта `postMessage({ type: 'CACHE_LOCALE', lang })` гарантовано закешував активну мову користувача одразу після запуску/зміни мови!).
   - Перевірити, щоб `vendor-tauri*`, `Reader*`, `HiddenWalletModal*` **не** потрапляли в обов’язковий `install`-прекеш.
   - Перевірити сумісність із `scripts/build-neu.js` (файл `precache-manifest.json`, якщо створюється, додати у `pwaFilesToRemove` в `build-neu.js`).
   - Забезпечити синхронізацію `CACHE_NAME` із версією `package.json` (перевірити `scripts/bump-version.js`).
2. **Роздільна стратегія завантаження для Web vs PWA**
   - У `src/components/modals/modalLoaders.ts` реалізувати `preloadPwaOfflineEditorBundle()` для режиму `isStandalone` (`display-mode: standalone` або подія `appinstalled`):
     - Прогріває в пам’яті/SW `DraftsModal`, `TemplatesModal`, `QueueModal`, `TagGroupsModal`, `TagPresetsModal`, `MentionsModal`, `SplitPostModal`, `TableImportModal`, `VideoEmbedModal`, `QuickStyleMenu`, `SettingsModal` і `fflate`.
     - Запускається через `requestIdleCallback` (з fallback на `setTimeout`), поважаючи `saveData`.
   - При події `appinstalled` у `src/hooks/usePwaAndNotifications.ts` надсилати в SW повідомлення `WARM_OFFLINE_EDITOR` (+ поточна мова користувача), щоб користувач, який щойно встановив PWA, отримав повний офлайн-пакет редактора негайно, ще до першого вимкнення мережі.
   - При перемиканні мови інтерфейсу також надсилати в SW `CACHE_LOCALE` для нової активної мови.
3. **Надійність офлайн-роботи черги та сховищ**
   - Перевірити, що створення/редагування/збереження чернеток, імпорт/експорт (MD, JSON, ZIP) та додавання дописів у чергу (`useSteemQueue.ts`, `useQueueScheduler.ts`) коректно працюють без інтернету й **не падають** на перевірці ноди чи RC (`navigator.onLine === false` → тихий офлайн-стан із відкладеною синхронізацією).
   - Перевірити `public/sw.js`:
     - При `install` використовувати індивідуальний `cache.add` з `Promise.allSettled`, щоб один тимчасовий збій не зірвав усю інсталяцію SW, але логувати відсутні критичні файли.
     - Додати обмеження на кількість старих версій кешів при `activate` (видаляти все, крім поточного `CACHE_NAME` і окремого незмінного кешу шрифтів, якщо розділятимете).
     - Перевірити, щоб `CacheManager` / «Очистити кеш» у налаштуваннях не ламав офлайн-оболонку редактора випадково (або чітко попереджав).
4. **Плавне оновлення SW (Update UX)**
   - Додати обробку нової версії SW (`waiting` → ненав’язливе сповіщення «Доступне оновлення → Оновити зараз», яке шле `SKIP_WAITING` і перезавантажує вкладку лише за згодою користувача, щоб не загубити незбережений текст).
5. **Опційний перемикач у налаштуваннях PWA (за бажанням, мінімальний UI)**
   - У `SettingsPwaTab` (`src/components/modals/settings/SettingsKeysAndPwaTabs.tsx`) можна показати простий стан офлайн-готовності («Редактор готовий до роботи офлайн» / кнопка «Оновити офлайн-кеш») — без системних логів чи зайвої телеметрії, строго в стилі дизайн-токенів і з локалізацією `uk`, `en`, `es`, `ko`.

## Критерії готовності
- [x] Після інсталяції PWA (без попереднього відкриття модалок) у DevTools → Application → Cache Storage присутні всі файли ядра редактора, `editorWorker`, активна локаль, `vendor-fflate`, та офлайн-модалки (`Drafts`, `Templates`, `Queue`, `Tags`, `Mentions`, `Split`, `TableImport`, `VideoEmbed`, `Settings`).
- [x] `vendor-tauri` не кешується у PWA.
- [x] У режимі Offline / Airplane Mode редактор відкривається, дозволяє писати, форматувати, працювати з чернетками й шаблонами, експортувати/імпортувати ZIP і планувати допис у чергу.
- [x] `scripts/build-neu.js` успішно чистить PWA-файли (`sw.js`, `manifest.json`, `precache-manifest.json`).
