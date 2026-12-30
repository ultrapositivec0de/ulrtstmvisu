# Етап 2: Доменні Zustand-стори замість стану в `App.tsx`

## Мета
Винести спільний крос-модульний стан із `src/App.tsx` (зараз ~393 рядки оркестрації 18 секцій хуків) у компактні доменні Zustand-стори, щоб `Header`, `Sidebar`, `EditorPane`, `Reader` і всі модалки підписувалися тільки на потрібні їм поля за допомогою вузьких селекторів.

## Вихідна точка (що зараз живе в `App.tsx` і прокидається вниз)
1. **Публікація і метадані поста**: `pubTitle`, `setPubTitle`, `pubTags`, `setPubTags`, `quickTags`, `setQuickTags`, `pinTag`, `pubLog`, `setPubLog`, `clearPubLogTimer`.
2. **Системний фідбек і діалоги**: `notify`, `systemDialog`, `setSystemDialog`, `confirmDialog`, `promptDialog`.
3. **Авторизація (не-секретні метадані сесії)**: `auth` (`authType`, `username`, `selectedVaultUser`, `showAccountPrompt`, `setShowAccountPrompt`, `autoInbox`, `handleSetAutoInbox`) — **увага до безпеки**: криптографічні ключі та Active/Owner Vault НЕ кладуться в загальний UI-стор!
4. **Плаваючий віджет та меню вікна**: `widgetPos`, `isWidgetVisible`, `setIsWidgetVisible`, `isWidgetMenuOpen`, `setIsWidgetMenuOpen`, `showLangMenu`, `showMobileToolsOpen`, `showMobileTools1`, `showMobileTools2`.
5. **Тема та стилі**: `useThemeAndStyles()` (перевірити дублювання з уже існуючим `src/store/themeStore.ts`).
6. **PWA і сповіщення**: `pwa` (`showNotificationList`, `showNotificationPopup`, `notifications`).

## Архітектурні обмеження (з `AGENTS.md`)
- **Криптографічна ізоляція**: щоденні ключі `SecurityService` та фінансові ключі Active/Owner залишаються виключно в окремих IndexedDB-контейнерах та ізольованих сервісах. У `authStore` дозволено зберігати **лише** публічні/UI-метадані (`username`, `authType`, `selectedVaultUser`, `showAccountPrompt`, `autoInbox`, стан блокування/сесії без відкритих приватних ключів).
- **Стори не містять JSX**, кожен стор — ≤ 350 рядків.
- **Тільки вузькі селектори**: `useStore((s) => s.field)` або `useShallow` з `zustand/react/shallow` для груп екшенів.

## Покрокові завдання

### 2.1. `src/store/publishStore.ts`
- Перенести `pubTitle`, `pubTags`, `quickTags`, `pinTag`, `pubLog` (+ внутрішній timer id для `clearPubLogTimer` / `setPubLog` з автоочищенням).
- Додати action `resetPublishDraftMeta()` та `notify(msg, type)` (або винести `notify` в `feedbackStore`).
- Переконатися, що `localStorage` синхронізація `quickTags` залишилась ідентичною `useAppNotifications`.
- Додати селектори: `selectPubMeta`, `usePublishStore.getState().setPubTitle(...)` для викликів із сервісів (`useImportExport`, `useDrafts`, `usePublishingManager`).

### 2.2. `src/store/feedbackStore.ts`
- Об’єднати `systemDialog` (`confirmDialog`, `promptDialog`, `setSystemDialog`) і тост-сповіщення (`pubLog`, `notify`, `clearPubLogTimer`).
- Побудувати Promise-обгортки `confirmDialog(...)` та `promptDialog(...)` як actions стору (на базі того, що зараз робить `src/hooks/useDialogs.ts`).
- Це дозволить прибрати `notify`, `confirmDialog`, `promptDialog`, `setSystemDialog`, `pubLog`, `setPubLog`, `clearPubLogTimer` із пропсів десятків компонентів.
- Використовувати `getCurrentTranslation` (із Етапу 1) для дефолтних заголовків/кнопок діалогів.

### 2.3. `src/store/authSessionStore.ts`
- Перенести лише UI/сесійні дані з `useSteemAuth`: `authType`, `username`, `selectedVaultUser`, `showAccountPrompt`, `autoInbox`, `isPinLocked`, `hasStoredUsers`, plus безпечні action-посилання/тригери (без зберігання приватних ключів у пам’яті стору поза існуючими сервісами).
- Синхронізувати `useSteemAuth()` як єдиний провайдер/ініціалізатор, що оновлює `authSessionStore` і містить криптооперації у `src/services/`.

### 2.4. `src/store/uiOverlayStore.ts` (або розширення `useEditorUiStore` / `useAppUIStore`)
- Винести тимчасовий UI-стан меню: `showLangMenu`, `showMobileToolsOpen`, `showMobileTools1`, `showMobileTools2`, `isWidgetMenuOpen`, `isWidgetVisible`, `widgetPos`, `isSpacingMenuOpen`.
- Залишити чіткий поділ:
  - `modalStore` — модальні вікна (`activeModal`, `previousModal`, `modalParams`, `isAudioPresetsModalOpen`, `isTableSelectorOpen`).
  - `appUIStore` — навігація й розкладка (`activeView`, `isSidebarOpen`, `isFullScreen`, `isEditorFullScreen`, `settingsTab`).
  - `editorUiStore` — налаштування редактора (`editorMode`, `wysiwygSpacing`, `editorFontSize`, `toolbarIconSize`, `enabledTools`, `widgetOpacity`, `widgetNoBorder`, `lockedToolsWidth`, `activeMobileTab`, `isEditorFocused`, `isMiniGalleryOpen`, `onDemandSyncEnabled`).
  - `themeStore` — перевірити, які поля з `useThemeAndStyles` ще не переїхали в `src/store/themeStore.ts`, і перенести їх туди (`visualStyle`, `neonTextColored`, `isDarkMode`, `themeColor`, `activeAssortment`, `editorFont`, etc.).

### 2.5. `src/store/notificationsStore.ts`
- Перенести UI-стан інбоксу/PWA-повідомлень із `usePwaAndNotifications`: `notifications`, `unreadCount`, `showNotificationList`, `showNotificationPopup`, `isPwaInstalled`, `canInstallPwa`, `notificationPermission`.
- Залишити фоновий поллінг/SW-логіку в хуку ініціалізації `usePwaAndNotifications`, який пише у `notificationsStore`.

### 2.6. Зберегти мости з існуючими хуками
- Не переписувати всі компоненти на цьому етапі — лише підготувати стори та підключити їх синхронно з хуками в `App.tsx`, щоб Етапи 3–6 виконувалися безпечно й незалежно.

## Файли, що зачіпаються
- Нові: `src/store/publishStore.ts`, `src/store/feedbackStore.ts`, `src/store/authSessionStore.ts`, `src/store/notificationsStore.ts`, `src/store/uiOverlayStore.ts`
- Оновлювані: `src/store/themeStore.ts`, `src/store/editorUiStore.ts`, `src/store/index.ts`, `src/hooks/useAppNotifications.ts`, `src/hooks/useDialogs.ts`, `src/hooks/useSteemAuth.ts`, `src/hooks/useThemeAndStyles.ts`, `src/hooks/usePwaAndNotifications.ts`, `src/hooks/useFloatingWidgetState.ts`, `src/hooks/useWindowInteractions.ts`

## Ризики та крайні випадки
- **Дубль джерела правди**: на час переходу чітко визначити, хто власник поля (стор), а хук лише викликає методи стору — жодних двох паралельних `useState` для одного значення.
- **Таймери `pubLog`**: обов’язково зберігати `timerId` поза станом Zustand (модульна змінна або ref всередині `publishStore`/`feedbackStore`), щоб `setPubLog` не запускав зайвий ререндер.
- **Зворотна сумісність `localStorage`**: ключі (`steem_users_v2`, `steem_app_active_view`, `steem_ondemand_sync`, `steem_quick_tags` тощо) мають залишитися без змін.

## Критерії готовності та перевірка
- Кожен новий стор має чітку типізацію TypeScript і розмір ≤ 350 рядків.
- Жоден приватний ключ / Active Key / PIN не потрапляє у загальні UI-стори.
- `npm run lint` та `npm run build` проходять чисто; поведінка застосунку 1-в-1 збігається з поточною.
