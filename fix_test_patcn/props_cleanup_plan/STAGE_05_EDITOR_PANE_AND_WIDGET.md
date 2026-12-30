# Етап 5: Розвантаження `EditorPane` та `TamedWidget` (123 / 57 → ≤10 пропсів)

## Мета
Скоротити `EditorPaneProps` (**123 пропси** — другий найбільший інтерфейс у проєкті), `TamedWidgetProps` (**57 пропсів**), `EditorTopBarProps` (**30 пропсів**) та `EditorScreenProps` (**32 пропси**) і прибрати хук-збирач `src/hooks/useEditorPaneProps.ts` (326 LOC).

## Вихідна точка (факти з коду)
- `src/components/editor/editorPaneTypes.ts` — **123 пропси**, змішані у 4 категорії:
  1. DOM refs (11 шт.: `editorPaneRef`, `editorRef`, `wysiwygRef`, `isSyncingRef`, `wysiwygLocalBackupTimeoutRef`, `wysiwygSyncTimeoutRef`, `lastSyncContentRef`, `fileInputRef`, `widgetRef`, `scrollRef` тощо).
  2. Стан UI/налаштувань/метаданих (50+ шт.: `isEditorFullScreen`, `vvHeight`, `activeMobileTab`, `visualStyle`, `isDarkMode`, `editorMode`, `wysiwygSpacing`, `editorFontSize`, `toolbarIconSize`, `activeTable`, `tableRect`, `isMiniGalleryOpen`, `images`, `widgetPos`, `enabledTools`, `widgetOpacity`, `widgetNoBorder`, `pubTitle`, `pubTags`, `drafts`, `lang`, `t`...).
  3. Сеттери (30+ шт.).
  4. Функції редактора/форматування/синхронізації (30+ шт.: `fmt`, `fmtLine`, `handleIndent`, `handleLink`, `importTable`, `saveCursorPosition`, `handleWysiwygKeyDown`, `updateContentFromWysiwyg`, `htmlToMarkdown`, `getMarked`, `insertImage`, `uploadImageFiles`, `TOOLS_MAP`...).
- `src/components/editor/EditorPane.tsx` — **468 LOC** (вище ліміту 350–400).
- `src/components/editor/TamedWidget.tsx` — 361 LOC, **57 пропсів**.
- `src/components/editor/EditorTopBar.tsx` — **30 пропсів**.
- `src/components/editor/WysiwygCanvas.tsx` — **24 пропси**.
- `src/components/screens/EditorScreen.tsx` — 162 LOC, **32 пропси**.

## Ключовий архітектурний прийом: `EditorRuntimeContext`
На відміну від серіалізованого стану (який чудово живе у Zustand), **DOM-рефи та стабільні імперативні методи редактора** (`editorRef`, `wysiwygRef`, `fmt`, `fmtLine`, `handleLink`, `insertAtCursor`, `insertImage`, `saveCursorPosition`, `updateContentFromWysiwyg` тощо) **НЕ можна** класти в реактивний Zustand-стор як часто оновлювані поля.
Рішення:
- **Стан (все, що впливає на рендер)** → Zustand-стори (`editorStore`, `editorUiStore`, `themeStore`, `appUIStore`, `modalStore`, `publishStore`, `galleryStore`, `uiOverlayStore`, `feedbackStore`, `deviceStore`).
- **DOM-рефи + імперативні дії + `TOOLS_MAP`** → легкий `src/context/EditorRuntimeContext.tsx` зі **стабільними посиланнями** (через `useMemo` + `useRef`/`useCallback`), який НЕ перерендерює підписників при наборі тексту.

## Покрокові завдання

### 5.1. Створити `EditorRuntimeContext`
- Файл: `src/context/EditorRuntimeContext.tsx` (≤ 200 LOC).
- Експортувати `EditorRuntimeProvider` та `useEditorRuntime()`.
- Вміст контексту: DOM-рефи з `useWorkspaceDOMRefs()`, стабільні екшени форматування (`fmt`, `fmtLine`, `handleIndent`, `handleLink`, `importTable`, `TOOLS_MAP`), операції вставки (`insertAtCursor`, `insertHtmlAtCursor`, `insertImage`, `uploadImageFiles`), табличні операції (`deleteActiveTableRow`, `deleteActiveTableCol`, `deleteActiveTable`), sync-хелпери (`saveCursorPosition`, `saveVisualSelection`, `updateContentFromWysiwyg`, `scrollCaretIntoView`).
- **Важливо**: жодного `content`, `activeFormats`, `wpm`, `pubTitle`, `isSidebarOpen` у контексті — щоб введення літери не ререндерило весь `EditorPane` і `TamedWidget`.

### 5.2. Розширити `editorUiStore` (за потреби)
- Переконатися, що стан редактора, який зараз прокидається через пропси, живе в `editorUiStore` / `uiOverlayStore`:
  - `activeTable`, `tableRect`, `isTableMenuExpanded`, `isTableMenuPinned`, `justInsertedUrl`, `menuDirection`, `floatingPos` (табличний і плаваючий UI-стан).
  - `editorMode`, `wysiwygSpacing`, `editorFontSize`, `toolbarIconSize`, `enabledTools`, `lockedToolsWidth`, `widgetOpacity`, `widgetNoBorder`, `widgetPos`, `isWidgetVisible`, `isWidgetMenuOpen`.
- **Увага**: для `tableRect` / `floatingPos` зберігати оновлення через `requestAnimationFrame` або лише при зміні координат, щоб не провокувати лишні ререндери.

### 5.3. Розвантажити дочірні компоненти редактора
- `TamedWidget.tsx` (57 → 0–3 пропси): `useEditorRuntime()` + `editorUiStore` + `uiOverlayStore` + `useTranslation()` + `useTypingSound` (або аудіо-хук).
- `EditorTopBar.tsx` (30 → 0–3 пропси): `editorUiStore` + `themeStore` + `publishStore` + `appUIStore` + `useEditorRuntime()` + `useTranslation()`.
- `WysiwygCanvas.tsx` (24 → ≤5 пропсів): `useEditorRuntime()` + вузькі селектори `editorUiStore`/`editorStore`.
- `MiniGalleryStrip.tsx`: `galleryStore` + `useEditorRuntime().insertImage` + `useTranslation()`.
- `TableFloatingActionMenu.tsx`, `EditorSpacingPopover.tsx`, `StatusBar.tsx`: перевести на стори + `useEditorRuntime()` + `useTranslation()`.
- `EditorPane.tsx` (468 → ≤350 LOC): винести чисто візуальні обгортки / обробку viewport-паддінгу, залишити чистий композитор екрана редактора.
- `EditorScreen.tsx` (32 → 1–2 пропси: лише `isVisible`).

### 5.4. Вивести з використання `useEditorPaneProps.ts`
- Замінити виклик `useEditorPaneProps` у `useAppWorkspaceSuite` / `buildWorkspaceViewProps` на `EditorRuntimeProvider` всередині `EditorScreen` (або над `AppWorkspaceHost`, щоб `HeaderFormattingToolbar` і `TableSelectorPopup` також мали доступ до `fmt` / `insertAtCursor`).
- Спростити `src/components/editor/editorPaneTypes.ts` (123 → ≤10 пропсів).

## Файли, що зачіпаються
- Новий: `src/context/EditorRuntimeContext.tsx`
- `src/components/editor/editorPaneTypes.ts`, `EditorPane.tsx`, `TamedWidget.tsx`, `EditorTopBar.tsx`, `WysiwygCanvas.tsx`, `MiniGalleryStrip.tsx`, `TableFloatingActionMenu.tsx`, `EditorSpacingPopover.tsx`, `StatusBar.tsx`
- `src/components/screens/EditorScreen.tsx`
- `src/hooks/useEditorPaneProps.ts`, `src/hooks/useWorkspaceEditorState.ts`
- `src/store/editorUiStore.ts`, `src/store/uiOverlayStore.ts`

## Ризики та крайні випадки
- **Синхронізація WYSIWYG ↔ Markdown**: **НЕ змінювати** логіку `useWysiwygSync`, `useEditorModeManager`, `htmlToMarkdown` або порядок викликів `saveVisualSelection` / `updateContentFromWysiwyg` — змінюється лише *спосіб доставки* посилань на ці функції та стан!
- **Клавіатура та `visualViewport`**: `vvHeight`, `offsetTop`, `viewportHeight`, `isKeyboardOpen`, `keyboardOffset` вже доступні через `useVisualViewport()` або `deviceStore` — не створювати два незалежні слухачі `visualViewport.resize` (перевірити, щоб слухач залишався один!).
- **Чистота ререндерів**: після міграції перевірити за допомогою React DevTools Profiler, що введення тексту в Markdown textarea або WYSIWYG не викликає ререндер `Header`, `Sidebar`, `AppModalsHost` та `TamedWidget` (якщо `activeFormats` не змінювався).

## Критерії готовності та перевірка
- `EditorPaneProps`: 123 → ≤ 10 пропсів.
- `TamedWidgetProps`: 57 → ≤ 5 пропсів.
- `EditorScreenProps`: 32 → ≤ 2 пропси.
- `EditorPane.tsx` ≤ 400 рядків.
- Повністю перевірено: перемикання режимів `visual ↔ markdown ↔ reading`, вставка зображень із MiniGallery/Sidebar, табличні меню (додавання/видалення рядків і стовпців), плаваючий віджет (`bottom` / `floating`), undo/redo, клавіатура на мобільному.
- `npm run lint` та `npm run build` проходять чисто.
