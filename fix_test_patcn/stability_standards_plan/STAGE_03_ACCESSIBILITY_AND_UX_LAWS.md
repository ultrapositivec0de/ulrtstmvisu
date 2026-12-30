# Етап 3: Доступність (WCAG 2.2) та закони юзабіліті

## Мета
Підняти доступність застосунку до відповідності ключовим критеріям WCAG 2.2 AA та покращити ергономіку взаємодії за законами Фіттса, Якоба й евристиками Нільсена: розблокувати масштабування екрану, зробити модалки повністю доступними з клавіатури та скрінрідерів, додати видимий фокус, замінити клікабельні `<div>`/`<span>` на семантичні кнопки та збільшити дрібні touch-зони.

## Вихідна точка (підтверджені факти)
- `index.html:15` — `maximum-scale=1.0, user-scalable=no` блокує pinch-to-zoom (порушує WCAG 2.2 SC 1.4.4). Також відсутній `<meta name="description">`.
- `src/components/modals/BaseModal.tsx` — немає `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, утримання фокусу (focus trap) та повернення фокусу на кнопку-тригер після закриття; обробка `Escape` жорстко прив'язана до `closeOnBackdropClick`.
- CSS: **0** правил `:focus-visible`.
- TSX: **26** елементів `<div>`/`<span>` з `onClick` замість семантичних `<button>`.
- Окремі кнопки дій у `Reader` і `CommentItem` мають малу площу натискання (`p-1` з іконками `12–14px`).

## Покрокові завдання

### 3.1. Виправлення `viewport` і метаданих у `index.html`
- Оновити `<meta name="viewport">` у `index.html:15`, прибравши `maximum-scale=1.0, user-scalable=no`:
  `width=device-width, initial-scale=1.0, viewport-fit=cover, interactive-widget=resizes-content`
- Додати базовий `<meta name="description">` синхронно з `og:description` та `metadata.json`.
- Перевірити, що при масштабуванні на мобільному `#main-header` та поля вводу не провокують неочікуваний зсув (в iOS Safari при потребі зберегти `font-size >= 16px` на інпутах замість блокування зуму).

### 3.2. Повна доступність `BaseModal.tsx` (WAI-ARIA Dialog Pattern)
- Додати `useId()` для зв'язки заголовка (`id={titleId}`) і контейнера діалогу:
  - `role="dialog"`
  - `aria-modal="true"`
  - `aria-labelledby={title ? titleId : undefined}`
  - `aria-label` fallback, якщо заголовок приховано.
- Реалізувати легкий власний хук `src/hooks/useModalFocusTrap.ts`:
  - при відкритті запам'ятовує `document.activeElement` і переносить фокус усередину модалки (на перший інтерактивний елемент або саму картку з `tabIndex={-1}`),
  - циклічно утримує `Tab` / `Shift+Tab` усередині модалки,
  - при закритті повертає фокус на елемент-тригер (якщо він ще в DOM).
- Розділити прапорець закриття по `Escape` (`closeOnEscape = true`) від `closeOnBackdropClick`, щоб критичні вікна могли явно керувати своєю поведінкою.
- Зберегти існуючу мобільну стабільність (`window.scrollTo(0, 0)`, `overscroll-contain`, `touch-action: none` на бекдропі).

### 3.3. Глобальні стилі `:focus-visible`
- Додати в `src/index.css` семантичне правило `:focus-visible` через CSS-змінні (`outline: 2px solid var(--accent); outline-offset: 2px;`) без `!important` і без зміни естетики для кліків мишею.
- Перевірити контрастність контуру фокусу на світлій, темній, AMOLED та neon темах.

### 3.4. Заміна клікабельних `<div>`/`<span>` на семантичні `<button>`
- Пройти список із `audit_standards.mjs` (починаючи з `OnboardingTourOverlay`, `AudioControlWidget`, `ImageLightboxModal`, `DocReaderSettingsMenu`, `EditorSpacingPopover`, `PreviewPane`, `TableSelectorPopup`, `AudioPresetsModal`, `DraftsModal`, `TagPresetsModal`).
- Замінити інтерактивні контейнери на `<button type="button">` або, якщо це справді контейнер-підкладка (backdrop), додати відповідну роль/клавіатурний сценарій (`onKeyDown` для `Escape`).
- Переконатися, що всі кнопки-іконки мають локалізовані `aria-label` або `title` (без хардкоду).

### 3.5. Touch-цілі за законом Фіттса та стани помилок
- Для дрібних кнопок дій у `ReaderFeedPostHeader`, `ReaderFeedPostActions`, `CommentItem`, `ReaderInboxReplyCard` збільшити зону натискання на мобільних екранах (`min-h-[36px] min-w-[36px]` або `p-2` на `pointer: coarse` / `< sm`, залишаючи компактний вигляд на десктопі).
- Перевірити наявність `aria-live="polite"` на контейнерах важливих тост-повідомлень (результат публікації, помилки RPC failover).

### 3.6. Перевірка результату
- Прогнати `node fix_test_patcn/audit_standards.mjs` — зафіксувати прогрес:
  - `divSpanOnClick`: значно зменшено (ціль — 0 інтерактивних контролів без `<button>`).
  - `focusVisibleCss` ≥ 1.
  - `roleDialog` та `ariaModal` присутні у `BaseModal`.
- Перевірити навігацію лише з клавіатури (`Tab`, `Shift+Tab`, `Enter`, `Escape`) у ключових модалках (`Settings`, `Publish`, `Keys`, `Drafts`).
- Виконати `npm run lint` та `npm run build`.

## Критерії готовності
- Pinch-to-zoom працює на мобільних пристроях (`user-scalable=no` відсутній).
- Усі модалки на базі `BaseModal` мають `role="dialog"`, `aria-modal="true"` і focus trap.
- Видимий фокус `:focus-visible` працює у всіх темах.
- Критичні дії на мобільному мають комфортну площу натискання.
- `npm run lint` і `npm run build` проходять чисто.
