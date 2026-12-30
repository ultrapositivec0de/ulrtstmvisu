# Етап 3: Декомпозиція `AppModals` та `AppModalsHost` (170 → ≤5 пропсів)

## Мета
Усунути найбільше скупчення пропсів у всьому проєкті — `AppModalsProps` (**170 пропсів**) і файл `src/components/modals/AppModals.tsx` (**1004 рядки**, що більш ніж удвічі перевищує ліміт 350–400 LOC), а також виконати раніше заплановану замітку `NOTE_PROP_DRILLING_OPTIMIZATION.md`.

## Вихідна точка (факти з коду)
- `src/components/modals/AppModals.tsx` — 1004 рядки, 170 пропсів, рендерить 16 модалок:
  `UnlockPinModal`, `KeysModal`, `PublishModal`, `TemplatesModal`, `TagPresetsModal`, `SplitPostModal`, `DraftsModal`, `MentionsModal`, `AboutModal`, `TagGroupsModal`, `QueueModal`, `TableImportModal`, `VideoEmbedModal`, `SettingsModal`, `HiddenWalletModal`, `PwaInstructionsModal`.
- `src/components/modals/AppModalsHost.tsx` — 243 рядки, 26 пропсів (включно з `modalsProps: AppModalsProps` = усі 170 пропсів), обгортає `AppModals` + `AccountPromptModal`, `NotificationToast`, `TableSelectorPopup`, `SystemDialogModal`, `ImageLightboxModal`, `ImageFormatGuardModal`, `LazyAudioPresetsModal`, `LazyImageOptimizerModal`.
- Найважчі дочірні модалки:
  - `SettingsModalProps` — **69 пропсів** (`src/components/modals/SettingsModal.tsx`, 322 LOC)
  - `PublishModalProps` — **57 пропсів** (`src/components/modals/PublishModal.tsx`, 392 LOC)
  - `KeysModalProps` — **30 пропсів** (`src/components/modals/KeysModal.tsx`)
  - `DraftsModalProps` — **25 пропсів** (`src/components/modals/DraftsModal.tsx`)
  - `KeysVaultSectionProps` — **24 пропси** (`src/components/modals/keys/KeysVaultSection.tsx`)
- Збирач: `src/hooks/useModalsProps.ts` (218 LOC) + `src/hooks/modals/modalsPropsTypes.ts`.

## Покрокові завдання

### 3.1. Розбити `AppModalsHost` / `AppModals` на автономний реєстр
- Винести рендеринг оверлеїв та тостів в окремий легкий компонент `src/components/modals/GlobalOverlaysHost.tsx`:
  - `NotificationToast` → читає `notificationsStore`.
  - `SystemDialogModal` → читає `feedbackStore`.
  - `pubLog` статус-тост → читає `feedbackStore` / `publishStore`.
  - `ImageLightboxModal` → вже використовує `lightboxStore`.
  - `ImageFormatGuardModal` → вже використовує `imageFormatGuardStore`.
  - `LazyImageOptimizerModal` → вже використовує `imageOptimizerStore`.
  - `LazyAudioPresetsModal` → читає `modalStore.isAudioPresetsModalOpen` (+ легкий контекст/стор або хук для `useTypingSound`).
  - `AccountPromptModal` → читає `authSessionStore`.
- Залишити в `AppModalsHost.tsx` виключно диспетчер `activeModal === '...'` через `useModalStore((s) => s.activeModal)` (без проміжного гігантського `AppModals.tsx` або з реекспортом, поки не приберемо старі імпорти).
- Забезпечити `window.scrollTo(0, 0)` при відкритті модалки та дотримання `BaseModal` і глобальних CSS-токенів (вимога `AGENTS.md`).

### 3.2. Міграція модалок пакетами (від найбільших до малих)

**Пакет А — Налаштування та інформаційні модалки**
- `SettingsModal.tsx` (69 → 0–2 пропси):
  - `themeStore` (`visualStyle`, `neonTextColored`, `isDarkMode`, `themeColor`, `activeAssortment`, `editorFont` тощо).
  - `appUIStore` (`settingsTab`, `setSettingsTab`), `modalStore` (`closeModal`).
  - `editorUiStore` (`editorFontSize`, `toolbarIconSize`, `wysiwygSpacing`, `onDemandSyncEnabled`, `beautifyEnabled`, `syncScrollEnabled`, `isLivePreviewEnabled`).
  - `notificationsStore` (PWA стан та налаштування).
  - `useTranslation()` замість `t`/`lang`.
  - Вкладки всередині `src/components/modals/settings/*` (таби Appearance, UiScale, Cache, Keys, Pwa, Gallery, Vault, About) також беруть потрібне зі сторів або вузьких локальних пропсів.
- `AboutModal.tsx` та `PwaInstructionsModal.tsx` → `useModalStore` + `notificationsStore` + `useTranslation()`.

**Пакет Б — Публікація та чернетки**
- `PublishModal.tsx` (57 → 0–3 пропси):
  - `publishStore` (`pubTitle`, `pubTags`, `quickTags`, `pinTag`, `pubLog`), `editorStore` (`content` читати **ліниво**, тільки коли модалка відкрита!), `authSessionStore`, `feedbackStore`, `useTranslation()`.
  - Операції публікації/черги/налаштувань поста (`postSettings`, `publishingSuite`, `publishingQueue`) — передавати через легкий `WorkspaceActionsContext` (для не-серіалізованих методів хуків) або окремий стор екшенів.
- `DraftsModal.tsx` (25 → 0–2 пропси), `TemplatesModal.tsx`, `TagPresetsModal.tsx`, `TagGroupsModal.tsx`, `QueueModal.tsx`, `SplitPostModal.tsx`.

**Пакет В — Ключі, Vault, редакторські допоміжні модалки**
- `KeysModal.tsx` (30 → 0–2 пропси) та `KeysVaultSection.tsx` (24 пропси):
  - UI-стан із `authSessionStore`, `modalStore`, `feedbackStore`, `useTranslation()`.
  - Криптооперації лишаються виключно в `SecurityService` / ізольованих сервісах Vault (жодного змішування контейнерів).
- `UnlockPinModal.tsx`, `HiddenWalletModal.tsx` — перевірити збереження суворої ізоляції Active/Owner ключів.
- `MentionsModal.tsx`, `TableImportModal.tsx`, `VideoEmbedModal.tsx`, `TableSelectorPopup.tsx` (перевірити локалізацію кнопок шаблонів таблиць!).

### 3.3. Зменшити / прибрати `useModalsProps.ts`
- Після переходу всіх 16 модалок прибрати `modalsProps` із `AppWorkspaceHost.tsx`, `buildWorkspaceViewProps.ts` та `useAppWorkspaceSuite.ts`.
- Видалити або залишити мінімальним `src/hooks/useModalsProps.ts` і `src/hooks/modals/modalsPropsTypes.ts`.
- Видалити залежність `AppModals.tsx` (або скоротити до < 250 LOC чистого `switch (activeModal)`).

## Файли, що зачіпаються
- `src/components/modals/AppModalsHost.tsx`, `src/components/modals/AppModals.tsx`, `src/components/modals/GlobalOverlaysHost.tsx` (новий)
- `src/components/modals/SettingsModal.tsx` + `src/components/modals/settings/*`
- `src/components/modals/PublishModal.tsx`, `DraftsModal.tsx`, `KeysModal.tsx`, `src/components/modals/keys/KeysVaultSection.tsx`, `MentionsModal.tsx`, `TemplatesModal.tsx`, `TagPresetsModal.tsx`, `TagGroupsModal.tsx`, `QueueModal.tsx`, `SplitPostModal.tsx`, `AboutModal.tsx`, `TableImportModal.tsx`, `VideoEmbedModal.tsx`, `UnlockPinModal.tsx`, `HiddenWalletModal.tsx`
- `src/hooks/useModalsProps.ts`, `src/hooks/modals/modalsPropsTypes.ts`

## Ризики та крайні випадки
- **Продуктивність `content` у `PublishModal`**: підписуватися на `useEditorStore((s) => s.content)` **лише всередині змонтованої модалки** (`activeModal === 'publish'`), щоб введення тексту в редакторі не викликало ререндери `AppModalsHost`.
- **Локалізація `TableSelectorPopup`**: окремо перевірити, що після переходу на `useTranslation()` підписи шаблонів таблиць показуються мовою користувача, а не ключами (регресія, яку згадували у `NOTE_PROP_DRILLING_OPTIMIZATION.md`).
- **Lazy loading**: зберегти `React.lazy` та `ModalSuspenseBoundary` для `AudioPresetsModal`, `ImageOptimizerModal` та інших важких модалок.
- **Зворотний потік `previousModal`**: зберегти поведінку `modalStore.closeModal()` / `previousModal` (наприклад, повернення зі `SettingsModal` або `KeysModal`).

## Критерії готовності та перевірка
- `AppModalsHost` викликається в `AppWorkspaceHost` як `<AppModalsHost />` (0–5 пропсів замість 170+26).
- Кожен файл модального шару ≤ 400 рядків.
- Вручну перевірено відкриття/закриття кожної модалки, перемикання вкладок у Settings, збереження чернетки, публікацію та відображення `TableSelectorPopup` на мобільному та десктопі.
- `npm run lint` та `npm run build` проходять чисто.
