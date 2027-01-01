# Етап 06 — Стабільність round-trip редактора, онбординг, кеш/WebKit і доступність

## Мета
Закрити залишкові функціональні та UX-дефекти, підтверджені повторним аудитом: нестабільність round-trip для списку після `<br>`, хвостовий пробіл порожнього пункту списку, точність мапінгу порожніх абзаців, мобільні переходи онбордингу, повноту очищення кешу WebKitGTK та дрібні питання доступності й термінології.

## Охоплені напрями та конкретні завдання

### 1. Механіка редактора (`editorSync` і `wysiwygOffsetMapper`)
1. **`para_then_br_then_list` (`Intro<br>- item 1<br>- item 2`):**
   - Зараз єдиний нестабільний round-trip (`unstable2: true`): на 1-му проході видає `Intro\n- item 1\n- item 2`, на 2-му — `Intro\n\n- item 1\n- item 2`.
   - Привести серіалізацію в `src/lib/editorSync.ts` до ідемпотентного результату (1-й прохід === 2-й прохід) і додати юніт-тест у `src/__tests__/editorSync.test.ts`.
2. **`ul_with_empty_li_br` (`<ul><li>Item 1</li><li><br></li></ul>`):**
   - Усунути зайвий хвостовий пробіл у `- ` під час серіалізації порожнього елемента списку (зберігаючи можливість продовжити ввод у візуальному режимі).
3. **`src/utils/editor/wysiwygOffsetMapper.ts`:**
   - Перевірити випадок, коли два сусідні зміщення на порожньому абзаці (наприклад, `12` та `13`) повертають однаковий `{ node: P, offset: 0 }`, та переконатись, що це не спричиняє стрибків каретки при перемиканні `Markdown ↔ Visual`.
   - Додати регресійні тести на курсор і порожні рядки.

### 2. Доступність (`a11y`) та термінологічна узгодженість
1. Перевірити `20` випадків `<div onClick>` / `<span onClick>` (найбільше у `src/components/onboarding/OnboardingTourOverlay.tsx` ×5, `CommentItem.tsx` ×2, `ReaderCurationPostCard.tsx` ×2):
   - Де елемент є інтерактивною дією — замінити на `<button type="button">` або додати `role="button"`, `tabIndex={0}` та обробку `Enter`/`Space`.
   - Де це суто backdrop-оверлей закриття модалки — переконатись, що є коректний `Escape`-хендлер і `aria-hidden` для скрінрідерів.
2. У `src/locales/uk.ts` уніфікувати єдине залишкове входження `ПІН` до загального стандарту проєкту `PIN` (`30 vs 1`), синхронно перевіривши `en`, `es`, `ko`.

### 3. Онбординг (`OnboardingTourOverlay.tsx`)
За даними `audit_onboarding_deep.mjs`:
1. Залишити автозапуск вимкненим, якщо така продуктова вимога зберігається, або чітко зафіксувати поведінку (opt-in через `AccountPromptModal`).
2. Додати `scrollIntoView({ behavior: 'smooth', block: 'center' })` для підсвічуваного елемента, щоб ціль туру не залишалась за межами екрана на вузьких смартфонах.
3. Додати коректні переходи між виглядами/меню для кроків туру, які потребують `reader`, відкриття мобільного сайдбару (`drafts-media`), мобільного меню форматування (`format-toolbar`) та вкладки налаштувань (`settings-themes`).
4. Перевірити конфлікт шарів `z-index` між `InteractiveGuideOverlay` та `OnboardingTourOverlay`, а також дублікати `data-tour` (при виборі вузла орієнтуватися лише на реально видимий елемент, `offsetParent !== null` / `getBoundingClientRect().width > 0`).

### 4. Кеш, `localStorage` та WebKitGTK (`cacheManagerService.ts` і `src-tauri/src/lib.rs`)
1. Перевірити `src-tauri/src/lib.rs` щодо глибини рекурсивного сканування WebKit-піддиректорій (`rustChecksWebkitSubdirsDeeperThan2: false` за аудитом). Розширити безпечно (не чіпаючи `PROTECTED_DIR_NAMES` — `IndexedDB` та `local storage`), з урахуванням ліміту глибини проти символічних посилань.
2. Проаналізувати **56** ключів `localStorage`, не згаданих у `cacheManagerService.ts`:
   - Налаштування користувача (тема, мова, шрифти, масштаб UI) **залишити поза очищенням кешу**.
   - Службові та тимчасові кеші (`steem_cached_curation_posts`, `steem_cached_posts`, `steem_cached_gallery_sort`, `steem_visual_html_is_stale`, `steem_editor_save_temp_visual_html`, `steem_last_notif_time`, `steem_pwa_banner_dismissed`) класифікувати й за потреби додати до відповідної категорії очищення в `cacheManagerService.ts`.
3. Не порушувати ізоляцію контейнерів IndexedDB для щоденного Posting-сейфу та приватного Active-гаманця.

### 5. Перевірка шляхів `dangerouslySetInnerHTML` та `!important`
1. Провести точковий огляд 10 місць `dangerouslySetInnerHTML` (`GlobalEditorStyles.tsx`, `CommentItem.tsx`, `PostRenderer.tsx`, `ReplyBox.tsx`, `ReaderCurationPostCard.tsx`, `InboxContextModal.tsx`, `InboxThreadNode.tsx`, `ReaderInboxReplyCard.tsx`, `ReaderProfileView.tsx`) — підтвердити, що кожен HTML-контент користувача попередньо проходить через `DOMPurify` / `sanitizeHtmlSafe`.
2. Перевірити `25` входжень `!important` у `src/`: залишити лише обґрунтовані утиліти доступності/reduced-motion і прибрати зайві перевизначення тем (правило `AGENTS.md`).

## Критерії приймання
- `para_then_br_then_list` стабільний (`unstable2: false`), `ul_with_empty_li_br` без хвостового пробілу.
- Усі нові регресійні тести в `src/__tests__/` проходять.
- Термінологія `PIN` у `uk.ts` узгоджена (`31 vs 0`), `uk/en/es/ko` мають однаковий набір ключів.
- Усі 10 шляхів `dangerouslySetInnerHTML` підтверджені як санітизовані.
- Нативні Tauri-плагіни (`fs`, `dialog`, `os`, `shell`) і функціональність кешу працюють без регресій на Linux/Windows/macOS.

## Перевірка
1. `npm run test`
2. `npm run lint`
3. `npm run build`
4. `npm run check:tauri`
5. `npx tsx fix_test_patcn/deep_static_audit.ts`
6. `node fix_test_patcn/audit_cache_paths_deep.mjs`
7. `node fix_test_patcn/audit_onboarding_deep.mjs`
