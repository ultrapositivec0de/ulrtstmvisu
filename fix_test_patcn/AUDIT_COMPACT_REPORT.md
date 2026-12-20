# Компактний звіт скрипт-аудиту проєкту UltraEditor

Дата: 2026-12-20  
Діагностичні скрипти (збережені у `./fix_test_patcn/`):
- `audit_plans_and_debt.mjs` → `out_plans_and_debt.json`
- `audit_onboarding_deep.mjs` → `out_onboarding.json`
- `audit_cache_paths_deep.mjs` → `out_cache.json`
- `audit_verify_bugs.ts` → `out_verify_bugs.json`

---

## 1. Невиконані / відкладені плани та залишки

- **`roadmap_v2/` (12 файлів)**: усі чекбокси відмічені `[x]` (37/37 у майстер-чеклісті). Явних `TODO`/`FIXME` у коді немає (єдиний збіг — іспанське слово `TODO` у `src/locales/es.ts:154`).
- **`fix_test_patcn/DOC_READER_ACTION_PLAN.md`**: **15/15 чекбоксів `[ ]` не відмічені**, хоча самі файли `src/components/docReader/*` (9 файлів) вже існують — план не синхронізовано з фактом.
- **Neutralino залишається в проєкті** (новий CI-воркфлоу підтягуватиме бінарні файли під час збірки, щоб не зберігати 20+ МБ у git). Згадані нижче 58 файлів/258 згадок не видаляються; коригується лише логіка підрахунку/очищення кешу.
- **Локалізація (`uk`, `en`, `es`, `ko`)**: повна синхронність — **1732/1732 ключів**, 0 пропусків (включно з 96 ключами онбордингу).
- **Якість та правила репозиторію**:
  - **39 файлів > 400 LOC** (найбільші: `AppModals.tsx` 934, `cacheManagerService.ts` 829, `imageCacheDb.ts` 823, `useReaderFeedData.ts` 801, `activeVaultService.ts` 661, `useEditorModeManager.ts` 630).
  - **1 порушення `window.confirm`**: `src/components/reader/feed/ReaderFeedPostCard.tsx:214`.
  - **5 файлів із сирими Tailwind-кольорами**: `DocReaderSettingsMenu.tsx` (11), `ImageLightboxModal.tsx` (10), `DocReaderSourceDrawer.tsx` (9), `DocReaderTOC.tsx` (7), `DocReaderToolbar.tsx` (7).
  - **30 `console.log`/`console.debug`** у `src/`.
  - **Розділені стори**: 11 файлів у `src/store/` та 8 у `src/stores/`.

---

## 2. Презентаційний режим та інтерактивний гід (Onboarding)

1. **Автозапуск вимкнено**: `src/store/onboardingStore.ts:95` — `maybeAutoStartTour()` завжди повертає `false`.
2. **Неповні переходи у турі (`src/components/onboarding/OnboardingTourOverlay.tsx`)**:
   - 6 кроків: `editor-modes`, `format-toolbar`, `drafts-media`, `publish-preflight`, `reader-profile`, `settings-themes`.
   - Тур вміє перемикати лише `editor` view (`requireEditorView`). **Відсутні**: перехід у `reader`, відкриття мобільного сайдбару (`drafts-media`), відкриття мобільного меню форматування (`HeaderMobileFormatMenu`), відкриття модалки налаштувань та `scrollIntoView`.
   - Якщо відкрита будь-яка модалка (`activeModal`), тур повністю ховається (`return null`, рядок 177).
   - Клік повз підсвітку викликає `skipTour()` і назавжди записує `hasSkippedTour: true`.
   - Дубльовані `data-tour` (по 2 вузли): `publish-preflight`, `drafts-media`, `settings-themes`, `format-toolbar`. На мобільних частина елементів прихована в закритих меню.
3. **Пробіли в поясненнях (`src/components/onboarding/onboardingGuideCatalog.ts`)**:
   - Немає окремої гілки для `data-tour="reader-profile"` (присутній у `Header.tsx:252`).
   - Усі кнопки з `data-tool` (жирний, курсив, списки, таблиця, відео, вирівнювання, кольори тощо) отримують **одне спільне пояснення** `t('guideItemFormatToolDesc')`.
   - Пошук для 12 дій іде по точному збігу локалізованого рядка (`actionLabel === t(...)`), решта елементів отримують загальний fallback `t('guideFallbackDesc')`.
   - Конфлікт шарів: `InteractiveGuideOverlay` має `z-[1150]`, а `OnboardingTourOverlay` — `z-[320]`.

---

## 3. Кеш, дублювання зображень і нативні шляхи (Tauri / Linux / Desktop)

### Де реально зберігаються дані
- **5 окремих IndexedDB**: `steem_image_cache_v1` (зображення/блоби), `steem_reader_feed_cache_v1`, `steem_reader_profile_cache_v1`, `steem_publish_queue_v2`, `steem_private_active_vault_v1`.
- **70 ключів `localStorage`**, з них **64** не згадуються у `cacheManagerService.ts` (переважно налаштування/UI, але серед них є й службові: `steem_visual_html_is_stale`, `steem_editor_save_temp_visual_html`, `steem_vote_logs`, `steem_cached_gallery_sort`, `steem_last_notif_time`, `steem_pwa_banner_dismissed`).
- **Cache API / Service Worker**: підключений у `usePwaAndNotifications.ts:250`.

### Виявлені прогалини та баги очищення
1. **Rust / Tauri (`src-tauri/src/lib.rs`) бачить не всі шляхи**:
   - Працює **тільки з Linux-змінними** `HOME`, `XDG_CACHE_HOME`, `XDG_DATA_HOME`. Не перевіряє **Windows** (`LOCALAPPDATA`, `APPDATA`, `%LOCALAPPDATA%\...\EBWebView`), **macOS** (`~/Library/Caches`, `~/Library/WebKit`), а також `app_data_dir`, `app_config_dir`, `temp_dir`.
   - Не містить у `KNOWN_APP_IDENTIFIERS` ідентифікаторів `js.neutralino.sample`, `dev-neu`, `neutralino-linux_x64`, `neutralino-linux_arm64`, `webkitgtk` (які є у `cacheManagerService.ts`).
   - У `is_strictly_cache_root` пропущено `webkitwebsitedata`; у `PROTECTED_DIR_NAMES` є `localstorage`, але немає `local storage` (з пробілом).
   - Рекурсія обмежена `depth < 2` / `depth > 3` і не заходить у `profiles`, `profile`, `service worker`.
   - **`clear_webview_browsing_data` (рядок 357)** не викликає нативний API очищення WebKit/WebView2 — лише повторно викликає `clear_linux_cache_targets(app, Vec::new())`. Поки застосунок відкритий, заблоковані файли кешу лишаються.
2. **Зображення, які «проходять мимо» та не видаляються**:
   - **Блоби IndexedDB у WebKitGTK** лежать у папках `databases`/`indexeddb`/`storage`, які `lib.rs` навмисно пропускає через `PROTECTED_DIR_NAMES`. Якщо в `imageCacheDb.ts:683` лишився хоча б 1 blob в іншому `source` (`onlySources`), `deleteDatabase()` не викликається — осиротілі `.blob`-файли на диску лишаються.
   - `clearNativeWebImageHttpCaches()` (`cacheManagerService.ts:556`) ріже шлях лише через `split('/')` (ламається на Windows `\`) і перевіряє `includes('/.cache/')` (Linux-only; при цьому **зачіпає ВСІ підпапки `~/.cache/`**, а не лише кеш зображень, навіть коли `nativeAndLinux: false`).
   - Дубльовані посилання/метадані лишаються у `localStorage` (`steem_uploaded_images_v2`, `steem_editor_source_links`), якщо не увімкнено `alsoRemoveImageLinks`.
3. **Помилковий підрахунок звільнених байтів (Neutralino)**:
   - `cacheManagerService.ts:507`: `allowed.set(p, d.sizeBytes)` записує розмір **усієї батьківської директорії** для кожної підпапки. При 3 підпапках сума `freedBytes` завищується у **3 рази**.

---

## 4. Механізми візуального редактора (WYSIWYG)

1. **Баг створення списку під параграфом — підтверджено симуляцією** (`src/hooks/editor/formatting/useWysiwygListToggle.ts:231–262`):
   - `Enter` у візуальному режимі (`useWysiwygKeyDown.ts:410`) вставляє `<br>` через `insertLineBreak`, тому рядки опиняються всередині **одного `<p>`** (`<p>Paragraph<br></p>` або `<p>Paragraph<br><br></p>`).
   - Коли каретка стоїть на порожньому рядку після `<br>`, браузер передає `startContainer = <p>`, `startOffset = 2`.
   - Алгоритм перевіряє `if (range.startOffset <= count)` (рядок 256): для `lines[0] = [TEXT("Paragraph"), BR]` `count = 2`, умова `2 <= 2` **істинна**, тому вибирається **верхній рядок 0 («Paragraph»)** замість порожнього рядка під ним!
   - Те саме відбувається для `<p>Paragraph<br>Line 2</p>` при `startOffset = 2`, `<p>Paragraph<br> <br></p>` при `startOffset = 2` і при позиції каретки на самому вузлі `<br>`.
   - **Чому допомагає пробіл**: після введення пробілу каретка потрапляє всередину `TEXT(" ")` (рядок 1) або на `startOffset = 3`, і цикл нарешті обирає потрібний рядок.
   - **Виправлення**: використовувати суворе `<` (`range.startOffset < count`) для межі після `<br>` та враховувати кейс каретки після завершального `<br>` як початок наступної `lines[i + 1]`.
2. **Списки задач (`- [ ]` / `- [x]`) втрачають чекбокси**:
   - `src/utils/markdownParser.ts:6`: у `DOM_PURIFY_CONFIG.ALLOWED_TAGS` **немає `'input'`**.
   - Тест round-trip: `- [ ] todo\n- [x] done` → `<ul><li> todo</li><li> done</li></ul>` → `- todo\n- done`.
   - Навіть гаряча вставка чекбокса у `useWysiwygKeyDown.ts:288` зникає після наступної синхронізації.
3. **Вкладені списки сплющуються** (`src/lib/editorSync.ts:175–202`):
   - `- item 1\n  - nested 1\n- item 2` → `- item 1\n- nested 1\n- item 2`.
   - `<ol><li>One<ol><li>Sub</li></ol></li><li>Two</li></ol>` → `1. One\n1. Sub\n2. Two`.
4. **Порожній пункт списку**: `<ul><li>Item 1</li><li><br></li></ul>` серіалізується у зламаний `- Item 1\n-`.
5. **Нестабільні round-trip та пробіли**:
   - `Intro<br>- item 1<br>- item 2` змінюється двічі (`\n` → `\n\n`).
   - `- a\n\n\n\n- b` нестабільний: на 1-му проході `- a\n\n\n- b`, на 2-му `- a\n\n- b` (через `editorSync.ts:338–341`, який кожного разу зрізає 1 `\n`).
   - Кінцеві порожні рядки (`<p><br></p>`, `<p> </p>`, `<p>&nbsp;</p>`, `<p>Text<br><br></p>`) повністю зрізаються `.trim()` (`editorSync.ts:342`).
   - `<div>Line 1</div><div>Line 2</div>` додає зайвий порожній рядок (`Line 1\n\nLine 2`).
   - Подвійна логіка збереження `\n{3,}` одночасно у `wysiwygDomSerializer.ts:58` та `markdownParser.ts:102`.
   - Дубльований обробник пробілу для Markdown-скорочень у `useWysiwygKeyDown.ts` (рядки 163–199 і 234–307).
   - Ліміт порожніх рядків: `\n{7,}` обрізається до `\n\n\n\n\n\n` (`editorSync.ts:333`).
   - `wysiwygOffsetMapper.ts:246–260` зіставляє порожні рядки за приблизним індексом (зсуви `12` і `13` обидва повертають `{ node: P, offset: 0 }`).
   - `editorSync.ts:301–302` очищує плейсхолдери через захардкоджений багатомовний regex.

---

## 5. Пріоритет виправлень

1. **Високий**: `useWysiwygListToggle.ts` (off-by-one `<=` на `<br>`), `DOM_PURIFY_CONFIG` (`input` для task-list), очищення дублюючої логіки `Enter`/`Space` у `useWysiwygKeyDown.ts`.
2. **Високий**: уніфікація кешу та `src-tauri/src/lib.rs` (кросплатформні шляхи Windows/macOS/Linux, нативне очищення WebView/WebKit, коректне очищення осиротілих blob-файлів, прибирання потрійного підрахунку `freedBytes`, фікс `split('/')`).
3. **Середній**: доопрацювання онбордингу (автопереходи в `reader`/меню/сайдбар, `scrollIntoView`, `reader-profile` + індивідуальні пояснення для `[data-tool]`, усунення конфлікту `z-index` і `skipTour()` при кліку поза карткою).
4. **Середній**: синхронізація `DOC_READER_ACTION_PLAN.md` + заміна `window.confirm` у `ReaderFeedPostCard.tsx:214` (Neutralino-файли та гілки коду **не чіпати**).
5. **Низький**: вкладені списки та стабільність пробілів у `editorSync.ts`, очищення raw Tailwind-класів у `docReader/*`, декомпозиція найбільших файлів (>600 LOC).
