# Етап 4: Розвантаження `Header` та `Sidebar` (64 / 80 → ≤5 пропсів)

## Мета
Перевести верхню панель (`Header`) і бічну панель галереї (`Sidebar`) на пряму підписку до Zustand-сторів і `useTranslation()`, одночасно розбивши два великі файли, що перевищують 400 рядків.

## Вихідна точка (факти з коду)
- **Header**:
  - `src/components/header/Header.tsx` — 362 LOC, **`HeaderProps` = 64 пропси**.
  - `src/components/header/HeaderRightActions.tsx` — **590 LOC**, **`HeaderRightActionsProps` = 44 пропси**.
  - `HeaderFormattingToolbar.tsx` (93 LOC), `HeaderMobileFormatMenu.tsx` (153 LOC), `HeaderNotificationsPopover.tsx` (126 LOC).
- **Sidebar**:
  - `src/components/sidebar/Sidebar.tsx` — 313 LOC, **`SidebarProps` = 80 пропсів**.
  - `src/components/sidebar/SidebarGalleryControlsPanel.tsx` — **458 LOC**, **`SidebarGalleryControlsPanelProps` = 47 пропсів**.
  - `src/components/sidebar/SidebarMediaResultsList.tsx` (208 LOC), `SidebarGalleryTabsHeader.tsx` (117 LOC).
  - Збирач: `src/hooks/useSidebarProps.ts` (137 LOC).

## Покрокові завдання

### 4.1. Розвантажити `Header` і підкомпоненти
- Підключити `Header.tsx` напряму до:
  - `appUIStore` (`activeView`, `setActiveView`, `isSidebarOpen`, `setIsSidebarOpen`, `isFullScreen`, `toggleFullScreen`, `isEditorFullScreen`, `setSettingsTab`).
  - `modalStore` (`setActiveModal`, `isAudioPresetsModalOpen`).
  - `themeStore` (`visualStyle`, `isDarkMode`, `neonTextColored`).
  - `uiOverlayStore` (`showLangMenu`, `setShowLangMenu`, `showMobileToolsOpen`, etc.).
  - `notificationsStore` (`unreadCount`, `notifications`, `showNotificationList`, `setShowNotificationList`).
  - `authSessionStore` (`username`, `authType`, `setShowAccountPrompt`).
  - `feedbackStore` (`notify`).
  - `useTranslation()` (`t`, `lang`, `setLang`).
- **Розділити `HeaderRightActions.tsx` (590 → ~250 LOC)**:
  - Виділити `HeaderLanguageMenu.tsx` (дропдаун мови з `max-w-[calc(100vw-1rem)]` та `flex-wrap` — вимога `AGENTS.md`).
  - Виділити `HeaderAccountMenu.tsx` / `HeaderMoreMenu.tsx` для дій експорту, теми, ключів, аудіо й налаштувань.
- `HeaderNotificationsPopover.tsx` — підписати напряму на `notificationsStore` + `appUIStore` + `useTranslation()`.
- `HeaderFormattingToolbar.tsx` і `HeaderMobileFormatMenu.tsx` — читають `editorUiStore` / `editorStore` (лише `activeFormats`), а методи форматування (`fmt`, `fmtLine`, `handleIndent`, `handleLink`, `importTable`) отримують через тонкий `EditorActionsContext` (із Етапу 5 або створити мінімальну версію вже тут).
- Перевірити **стабільність `#main-header`**: жодних зсувів по вертикалі та горизонтального overflow на вузьких мобільних екранах.

### 4.2. Розвантажити `Sidebar` і галерею
- Перевірити, чи потрібен легкий `src/store/galleryStore.ts` для стану галереї (активна вкладка галереї, фільтри, пошуковий запит, список завантажених/знайдених зображень, стан завантаження, layout/watermark опції).
  - Створити `src/store/galleryStore.ts`, якщо ці поля зараз живуть локально в `useSteemGallery` (`src/hooks/useSteemGallery.ts`, ~20 KB) і прокидаються у `Sidebar`, `EditorPane` (`MiniGalleryStrip`) і `SettingsGalleryTab`.
  - Вигода: один стор одночасно прибирає prop drilling у `Sidebar`, `MiniGalleryStrip` та вкладці галереї в `SettingsModal`!
- Підключити `Sidebar.tsx` напряму до `appUIStore` (`isSidebarOpen`, `setIsSidebarOpen`), `modalStore`, `themeStore`, `feedbackStore`, `galleryStore`, `useTranslation()`.
- **Розділити `SidebarGalleryControlsPanel.tsx` (458 → ≤300 LOC)** на:
  - секцію завантаження/пошуку,
  - секцію параметрів вставки/формату,
  - підписати підкомпоненти на `galleryStore` та `mediaPreferencesStore` / `imageOptimizerStore` (які вже існують у `src/store/`).
- `SidebarMediaResultsList.tsx` і `SidebarGalleryTabsHeader.tsx` — перевести на `galleryStore` + `useTranslation()`.
- Прибрати `src/hooks/useSidebarProps.ts` (або лишити мінімальну обгортку для `insertImage` / `uploadImageFiles`, якщо вони ще живуть у сервісному хуку).

## Файли, що зачіпаються
- `src/components/header/Header.tsx`, `HeaderRightActions.tsx`, `HeaderNotificationsPopover.tsx`, `HeaderFormattingToolbar.tsx`, `HeaderMobileFormatMenu.tsx`
- Нові (опційно): `src/components/header/HeaderLanguageMenu.tsx`, `src/components/header/HeaderMoreMenu.tsx`, `src/store/galleryStore.ts`
- `src/components/sidebar/Sidebar.tsx`, `SidebarGalleryControlsPanel.tsx`, `SidebarMediaResultsList.tsx`, `SidebarGalleryTabsHeader.tsx`
- `src/hooks/useSidebarProps.ts`, `src/hooks/useSteemGallery.ts`
- `src/hooks/workspace/buildWorkspaceViewProps.ts`

## Ризики та крайні випадки
- **Мобільні меню в `Header`**: перевірити `max-w-[calc(100vw-1rem)]`, `flex-wrap`, `overscroll-behavior: contain` — щоб не з’явився горизонтальний скрол на 320–375px екранах.
- **Семантичні змінні CSS**: при винесенні підкомпонентів не допускати raw Tailwind кольорів (`bg-white`, `text-slate-*`) — тільки CSS змінні з `src/index.css`.
- **Ререндери при введенні тексту**: `Header` не повинен підписуватися на `useEditorStore((s) => s.content)`.

## Критерії готовності та перевірка
- `HeaderProps`: 64 → ≤ 5 пропсів (і `HeaderRightActionsProps`: 44 → ≤ 5).
- `SidebarProps`: 80 → ≤ 5 пропсів (`SidebarGalleryControlsPanelProps`: 47 → ≤ 8).
- Жоден файл у `src/components/header/` та `src/components/sidebar/` не перевищує 400 рядків.
- Всі дії хедеру (мова, акаунт, нотифікації, тема, фулскрін, інструменти форматування) та галереї (завантаження, пошук, вставка в редактор, видалення) працюють без регресій.
- `npm run lint` та `npm run build` проходять чисто.
