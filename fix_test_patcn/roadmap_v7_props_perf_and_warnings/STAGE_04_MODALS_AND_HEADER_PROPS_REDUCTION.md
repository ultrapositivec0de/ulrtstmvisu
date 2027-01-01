# Етап 04 — Декомпозиція пропсів модальних вікон і хедера та типізація стиків

## Мета
Скоротити решту великих `*Props` інтерфейсів (`SettingsModal`, `PublishModal`, `HeaderRightActions`, `HeaderDocumentToolsMenus`, `KeysModal`, `EditorTopBar`), прибрати надлишковий prop-drilling у модальних мостах, зберегти абсолютну цілісність контрактів (`0` пропущених обов’язкових пропсів) і точково зменшити кількість `any` саме на стиках компонентів.

## Охоплені файли та конкретні завдання

### 1. Модальні вікна (внутрішнє читання Zustand замість довгих списків у мостах)
Оскільки `SettingsModal`, `PublishModal` і `KeysModal` уже монтуються лише у відкритому стані, основний виграш тут — **стабільність під час змін окремих налаштувань** (перемикач у вкладці «Зовнішній вигляд» не має перерендерювати весь вміст інших вкладок), чистота коду та легкість підтримки:
1. **`SettingsModalProps` (`69` пропсів, `src/components/modals/SettingsModal.tsx` та `CoreModalBridges.tsx`):**
   - Перевести підкомпоненти вкладок (`SettingsAppearanceSection`, `SettingsGalleryAndVaultTabs`, `SettingsKeysAndPwaTabs`, `SettingsAboutTab`) на прямі атомарні селектори `useThemeStore`, `useAppUIStore`, `useUiOverlayStore`, `useAuthSessionStore`, `useNotificationsStore`, `useFeedbackStore`, `useModalStore`.
   - Залишити у `SettingsModalProps` лише контракт діалогу (`isOpen`, `onClose`) та секрети/колбеки, які не мають зберігатися у глобальних сторах (`vaultSecrets`, `handleClearCache`, `handleInstallPwa` тощо). Цільовий орієнтир: `<= 20` пропсів.
2. **`PublishModalProps` (`57` пропсів, `src/components/modals/PublishModal.tsx` та `CoreModalBridges.tsx`):**
   - Перевести поля акаунту, публікації та сповіщень (`authSessionStore`, `publishStore`, `feedbackStore`, `modalStore`, `editorStore`) на прямі селектори всередині `PublishModal` і його підкомпонентів (`PublishAccountSelector` тощо).
   - Зберегти суворий поділ криптографічних сховищ (`vaultPin` та `initVault` не класти в незахищений персистентний стор). Цільовий орієнтир: `<= 22` пропсів.
3. **`KeysModalProps` (`30` пропсів, `src/components/modals/KeysModal.tsx` та `CoreModalBridges.tsx`):**
   - Аналогічно прибрати прокидання полів `authSessionStore` і `feedbackStore` через міст, залишивши лише ізольовані параметри PIN/API-ключів (`secrets`). Цільовий орієнтир: `<= 15` пропсів.
4. **Заокруглити `SplitPostModal`:** переконатись, що опціональний `wordsCount` або коректно використовується, або прибирається на користь єдиного джерела `useEditorStore` (прибравши подвійне джерело істини).

### 2. Панелі `Header` (`HeaderRightActions` і `HeaderDocumentToolsMenus`)
1. `src/components/header/HeaderRightActions.tsx` (`44` пропси) — перенести прапорці UI/акаунту/сповіщень/модалок (`activeView`, `activeModal`, `isSidebarOpen`, `username`, `authType`, `unreadCount`, `setActiveModal`, `setSettingsTab`, `t` через `useTranslation`) на прямі селектори всередині компонента.
2. `src/components/header/HeaderDocumentToolsMenus.tsx` (`34` пропси) — прибрати прокидання `activeFormats`, `t` та перемикачів режимів, якщо вони доступні через `useEditorStore` / `useAppUIStore` / `useTranslation`.
3. Зберегти стабільність `#main-header` та мобільні обмеження `max-w-[calc(100vw-1rem)]` / `flex-wrap` (правило `AGENTS.md`).
4. Огорнути `HeaderRightActions` і `HeaderDocumentToolsMenus` у `React.memo` після зменшення пропсів, щоб друк у редакторі не перемальовував праву частину хедера.

### 3. Точкове скорочення `any` на критичних стиках (без ризикового переписування всього проєкту)
Із `868` попереджень `@typescript-eslint/no-explicit-any` у цьому етапі сфокусуватись саме на стиках пропсів та сторів:
- `src/components/modals/bridges/types.ts` та `CoreModalBridges.tsx` / `ContentModalBridges.tsx` / `UtilityModalBridges.tsx`
- `src/store/modalStore.ts`, `src/store/authSessionStore.ts`, `src/store/feedbackStore.ts`, `src/store/notificationsStore.ts`
- `src/components/common/MobileBottomBar.tsx` (`setSettingsTab: (tab: any)`, `t: (key: any)`) → типізувати через реальні `SettingsTab` і `TranslationKey`
- `src/components/editor/editorPaneTypes.ts` → прибрати `any` з ключових пропсів форматування та рефів

### 4. Дотримання правил локалізації та безпеки
- Не додавати жорстко прописані рядки чи inline-фолбеки `t('...') || '...'`.
- Зберігати повну ізоляцію щоденного Posting-сейфу (`SecurityService`) та приватного Active-гаманця (`activeVaultService`).

## Критерії приймання
- `SettingsModalProps <= 20`, `PublishModalProps <= 22`, `KeysModalProps <= 15`, `HeaderRightActionsProps <= 20`, `HeaderDocumentToolsMenusProps <= 18`.
- `0` пропущених обов’язкових і `0` зайвих пропсів у всіх 17 модальних мостах (перевіряється через AST-скрипт).
- Кількість `@typescript-eslint/no-explicit-any` помітно зменшено саме в `src/store/*`, `src/components/modals/bridges/*`, `MobileBottomBar.tsx` та `editorPaneTypes.ts`.
- Усі модалки відкриваються/закриваються коректно на десктопі та мобільних без зсуву `#main-header`.

## Перевірка
1. `node fix_test_patcn/audit_props.mjs`
2. `npm run lint`
3. `npm run test`
4. `npm run build`
