# Етап 03 — Декомпозиція пропсів `EditorPane` і `Sidebar` та мемоізація `EditorScreen`

## Мета
Радикально зменшити кількість зайвих перерендерів у головному робочому екрані редактора (`EditorScreen` → `Sidebar` та `EditorPane`), скоротивши монолітні інтерфейси `EditorPaneProps` (`76`) і `SidebarProps` (`69`). Це напряму покращує плавність введення тексту, стабільність на мобільних пристроях та знижує споживання CPU/батареї.

## Діагностична основа
За даними повторного аудиту:
- `EditorPaneProps` (`src/components/editor/editorPaneTypes.ts`) налічує **76** пропсів.
- `SidebarProps` (`src/components/sidebar/Sidebar.tsx`) налічує **69** пропсів.
- `SidebarGalleryControlsPanelProps` — **48**, `SidebarMediaResultsListProps` — **36**, `EditorTopBarProps` — **32**, `MobileBottomBarProps` — **18**.
- Компоненти `EditorPane`, `Sidebar`, `SidebarMediaResultsList`, `SidebarGalleryControlsPanel` наразі **не обгорнуті** у `React.memo`.
- У `src/components/screens/EditorScreen.tsx` об’єкти `sidebarProps` і `editorPaneProps` перебудовуються при зміні будь-якого поля великих контейнерів (`gallery`, `editorCore`, `floatingWidget`, `domRefs`) або сусідніх полів (`activeModal`, `vvHeight`, `keyboardOffset`, `isSidebarOpen`, `pubTitle`).

## Архітектурна стратегія (поступово, без розриву контрактів)

### 1. Розділення часто оновлюваних значень і стабільних екшенів у `EditorScreen.tsx`
- Провести аудит підписок у `EditorScreen.tsx`: які поля з Zustand (`activeModal`, `pubTitle`, `setPubTitle`, `widgetPos`, `isSidebarOpen`) викликають перерендер усього `EditorScreen` разом із `<Sidebar />` і `<EditorPane />`.
- Перенести `pubTitle`/`setPubTitle` та `activeModal`/`setActiveModal` максимально близько до листкових споживачів (наприклад, у `MobileBottomBar` напряму через атомарні селектори `usePublishStore`/`useModalStore`), щоб друк у полі заголовка або відкриття модалки не перебудовувало об’єкти пропсів `Sidebar` і `EditorPane`.
- Перевірити, чи `useWorkspaceContext()` у `EditorScreen` не провокує перерендер усього дерева через зміну `viewport.vvHeight` під час анімації клавіатури на Android/iOS; передавати високочастотні значення геометрії клавіатури точково лише туди, де вони реально використовуються (`TamedWidget` / `WysiwygCanvas` / CSS custom properties).

### 2. Скорочення `EditorPaneProps` (ціль: `< 35` пропсів)
- Перевести чисто візуальні/UI-налаштування, які вже існують у Zustand-сторах (`themeStore`, `editorStore`, `deviceStore`, `uiOverlayStore`, `editorUiStore`, `performanceStore`), на прямі атомарні селектори всередині `EditorPane`, `EditorTopBar`, `WysiwygCanvas`, `TamedWidget` та `MiniGalleryStrip`:
  - `visualStyle`, `isDarkMode`, `neonTextColored`, `editorFontSize`, `toolbarIconSize`, `wysiwygSpacing` та їхні сеттери.
  - `performanceMode`, `isSpacingMenuOpen`, `setIsSpacingMenuOpen`, `justInsertedUrl`, `setJustInsertedUrl`.
  - Стани `keyboardOffset`, `viewportHeight`, `offsetTop`, `vvHeight`, `isKeyboardOpen` — за можливості читати через селектор `useDeviceStore`/існуючий viewport-стор там, де потрібна жива геометрія.
- Згрупувати залишкові доменні контракти `EditorPane` у стабільні інтерфейси (або передавати через `useWorkspaceContext` лише у точках, де це не додає зайвих підписок): `refs`, `tableActions`, `formatActions`, `wysiwygBridge`.
- Не чіпати критичну синхронізацію курсора (`useWysiwygSync`, `isSyncingRef`, `lastSyncContentRef`) — рефи залишаються стабільними об’єктами.

### 3. Скорочення `SidebarProps` (ціль: `< 30` пропсів) та підкомпонентів галереї
- Перевести `performanceMode`, `setPerformanceMode`, `isGalleryCollapsed`, `isTrafficOptimized`, `galleryView`, `galleryMode` та налаштування макета сітки на легкий доменний Zustand-стор або компактний контекст галереї (`GalleryContext`) без перерендеру `EditorPane` при перемиканні фільтрів чи сортування зображень у сайдбарі.
- Скоротити прокидання пропсів у `SidebarGalleryControlsPanel` (із `48` → `< 25`) і `SidebarMediaResultsList` (із `36` → `< 20`), зберігаючи сумісність із типом `CachedImageFilter` / `CachedImageSortOrder`.
- Залишити чітке розділення відповідальності: сайдбар не повинен перебудовуватись під час набору тексту в редакторі (`editorStore.content`).

### 4. Точкова мемоізація та енергоефективність
- Додати `React.memo` для `EditorPane`, `Sidebar`, `EditorTopBar`, `SidebarGalleryControlsPanel`, `SidebarMediaResultsList` і `MobileBottomBar` **лише після** стабілізації їхніх пропсів (щоб не було «порожнього» `memo` з щоразу новими інлайн-стрілками).
- Замінити інлайн-колбеки на кшталт `onOpenAudioPresetsModal: () => setIsAudioPresetsModalOpen(true)` та `onSelectAccount: (user, type) => ...` у `EditorScreen.tsx` на `useCallback` або прямий виклик екшену стора всередині дочірнього компонента.
- Переконатись, що жодна з нових мемоізацій не порушує реактивність перемикання мов (`uk`, `en`, `es`, `ko`), тем (зокрема AMOLED/світла) та мобільного/планшетного розкладу.

## Критерії приймання
- `EditorPaneProps` суттєво скорочено (орієнтир `<= 35` пропсів).
- `SidebarProps` суттєво скорочено (орієнтир `<= 30` пропсів).
- Під час введення тексту в `WysiwygCanvas` або Markdown-редакторі `Sidebar` та `MobileBottomBar` не виконують зайвих перерендерів (підтвердити перевіркою посилань/профайлінгом або модульним тестом лічильника рендерів).
- Усі 12+ тестових файлів `vitest`, `tsc`, `eslint` і `vite build` проходять чисто.
- `fix_test_patcn/audit_props.mjs` фіксує суттєве зниження кількості `*Props` із `>= 20` пропсами.

## Перевірка
1. `node fix_test_patcn/audit_props.mjs`
2. `npm run lint`
3. `npm run test`
4. `npm run build`
5. `npx tsx fix_test_patcn/audit_refactoring_integrity.ts`
