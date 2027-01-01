# Етап 3: Прелоад модалок та захист від помилок підвантаження чанків

## Мета
Зробити відкриття лінивих модалок миттєвим без зайвого споживання трафіку на старті та коректно обробляти мережеві збої або застарілі чанки після оновлення застосунку.

## Поточний стан (що вже зроблено)
- У `src/components/modals/modalLoaders.ts` реалізовано `createCachedLoader` (кешує проміс, скидає при помилці) та `scheduleFrequentModalPreload()`.
- Частина тригерів уже має прелоад на `onPointerEnter` / `onPointerDown` / `onFocus`:
  - `HeaderRightActions.tsx` → `KeysModal`, `SettingsModal`, `PublishModal`.
  - `HeaderDocumentToolsMenus.tsx` → `SplitPostModal`, `QueueModal`, `DraftsModal`.
  - `HeaderThemeAndLangMenus.tsx` → `SettingsModal`.
  - `MobileBottomBar.tsx` → `PublishModal`, `SettingsModal`.
  - `SettingsModal.tsx` → вкладки `gallery`/`vault`, `keys`/`pwa`, `about`.

## Задачі
1. **Переглянути список у `preloadFrequentModals()`**
   - Прибрати `loadHiddenWalletModal` (171 KB raw / 28.8 KB gzip) із безумовного авто-прелоаду — вантажити його лише при наведенні/натисканні або якщо у користувача вже налаштований прихований гаманець.
   - Розділити прелоад на два окремі профілі в `modalLoaders.ts`:
     - **Web-профіль (звичайний браузер):** мінімальний (лише `SettingsModal`, `QuickStyleMenu`, `PublishModal`, `KeysModal`, із великим пріоритетом подій `pointerenter`/`pointerdown`).
     - **PWA-профіль (`display-mode: standalone` / встановлений PWA):** розширений офлайн-набір (детально в Етапі 4).
2. **Додати перевірку стану мережі (`Network Information API`)**
   - Створити утиліту `shouldSkipBackgroundPreload()` (перевіряє `navigator.connection?.saveData === true`, `effectiveType` у `['slow-2g', '2g']`, а також `performanceMode` / `lowGpuMode` там, де доречно).
   - Не запускати фоновий авто-прелоад, якщо користувач увімкнув економію трафіку; при цьому прямий `onPointerDown` / `click` завжди працює.
3. **Покрити прелоадом решту кнопок відкриття модалок**
   - Перевірити всі місця, що викликають `setActiveModal(...)`, `setIsSMenuOpen(true)` або відкривають `AudioPresetsModal` / `ImageOptimizerModal` / `AboutModal` / `TemplatesModal` / `TagGroupsModal` / `TagPresetsModal` / `MentionsModal` / `TableImportModal` / `VideoEmbedModal` / `HiddenWalletModal` / `PwaInstructionsModal`.
   - Винести легкий helper `getModalPreloadHandlers(loader)` (повертає `{ onPointerEnter, onPointerDown, onFocus }`), щоб не дублювати однакові inline-стрілки.
   - Не превантажувати `ImageOptimizerModal` або `AudioPresetsModal` автоматично при старті — лише за наміром користувача.
4. **Обробка `vite:preloadError` та надійний Retry UI**
   - У `src/main.tsx` додати слухач `window.addEventListener('vite:preloadError', ...)`:
     - При одноразовому збої після деплою нової версії — безпечно запропонувати/виконати перезавантаження (із захистом від нескінченного циклу через `sessionStorage`).
     - Якщо мережа відсутня (`!navigator.onLine`) — **не** перезавантажувати сторінку, а дати зрозуміле локалізоване повідомлення.
   - Розширити `src/components/modals/ModalSuspenseBoundary.tsx` локальним React Error Boundary із кнопкою «Спробувати ще раз» / «Закрити», використовуючи ключі локалізації у `src/locales/{uk,en,es,ko}.ts` і дизайн-токени з `src/index.css`.

## Критерії готовності
- [x] `HiddenWalletModal` не вантажиться автоматично на кожному старті.
- [x] Економія трафіку (`saveData`) вимикає фоновий прелоад.
- [x] Усі кнопки відкриття модалок використовують єдиний helper прелоаду на наведення/натискання/фокус.
- [x] При офлайн/збійному імпорті чанка модалка не зависає на нескінченному спінері, а показує коректне повідомлення з можливістю повтору.
- [x] Усі нові UI-тексти синхронізовані в `uk`, `en`, `es`, `ko`.
