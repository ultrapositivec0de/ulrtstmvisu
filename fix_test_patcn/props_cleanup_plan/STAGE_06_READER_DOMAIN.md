# Етап 6: Розвантаження модуля `Reader` (54 / 50 / 41 → локальні дані)

## Мета
Очистити дерево компонентів читалки (`Reader`) від зайвого прокидання спільного стану та колбеків, а також розбити `Reader.tsx` (472 LOC) і `ReaderFeedPostCard.tsx` (547 LOC), щоб у пропсах залишилися лише справді локальні дані (наприклад, `post`, `comment`, `index`, `isVisible`).

## Вихідна точка (факти з коду)
- `src/components/Reader.tsx` — **472 LOC**, **`ReaderProps` = 27 пропсів**.
- `src/components/reader/ReaderCurationView.tsx` — 241 LOC, **`ReaderCurationViewProps` = 54 пропси**.
- `src/components/reader/ReaderFeedView.tsx` — 277 LOC, **`ReaderFeedViewProps` = 50 пропсів**.
- `src/components/reader/ReaderTopHeader.tsx` — 324 LOC, **`ReaderTopHeaderProps` = 41 пропс**.
- `src/components/reader/feed/ReaderFeedPostCard.tsx` — **547 LOC**, **`ReaderFeedPostCardProps` = 41 пропс**.
- `src/components/reader/ReaderInboxDrawer.tsx` — **`ReaderInboxDrawerProps` = 38 пропсів**.
- `src/components/reader/profile/ReaderProfileView.tsx` — **`ReaderProfileViewProps` = 36 пропсів**.
- `src/components/reader/ReaderQuickPanel.tsx` — **`ReaderQuickPanelProps` = 31 пропс**.
- `src/components/reader/inbox/ReaderInboxReplyCard.tsx` — **`ReaderInboxReplyCardProps` = 27 пропсів**.
- **Гарна новина**: більшість підкомпонентів **вже** імпортують `useReaderStore` із `src/store/readerStore.ts`! Проблема в тому, що паралельно все ще прокидаються десятки пропсів із `Reader.tsx` та `useReaderOrchestration.ts`.

## Покрокові завдання

### 6.1. Аудит і розширення `src/store/readerStore.ts`
- Зіставити `useReaderOrchestration.ts` та `src/store/readerStore.ts`:
  - Перенести в `readerStore` решту спільного UI-стану читалки (активний режим стрічки, фільтри/теги, режим перегляду `feed`/`curation`/`settings`, відкритий `showInbox`, `showQuickPanel`, `isReaderHeaderOpen`, вибраний `selectedPost`, `isDetailView`, стан батч-голосування/фільтрів курації).
  - Переконатися, що стан профілю залишається в `src/store/readerProfileStore.ts` (вже є).
- Для **блокчейн-дій** (`vote`, `reblog`, `follow`, `mute`, `reply`, `openInEditor`, `editPost`), які зараз приходять із `useReaderBlockchainActions` (20 KB) і прокидаються через 4 рівні вниз (`Reader → FeedView → PostCard → CommentItem`):
  - Створити тонкий `src/context/ReaderActionsContext.tsx` (стабільні посилання через `useMemo`), або винести безпосередні виклики у `useReaderActions` / `readerStore` + `authSessionStore` + `feedbackStore`.

### 6.2. Спростити `Reader.tsx` і `ReaderScreen.tsx`
- `ReaderScreen.tsx` приймає лише `isVisible` (уже майже так — прибрати spread `...readerProps`).
- `Reader.tsx` (472 → ≤300 LOC):
  - Бере `t`/`lang` з `useTranslation()`, `username`/`authType` з `authSessionStore`, `theme` з `themeStore`, `notifications` з `notificationsStore`, `feedback` з `feedbackStore`, `activeView` з `appUIStore`.
  - Огортає дочірні view у `<ReaderActionsProvider>` (замість передачі 15–20 колбеків у кожен дочірній компонент).

### 6.3. Розвантажити основні екрани читалки
- **`ReaderCurationView.tsx` (54 → ≤5 пропсів)** + його підкомпоненти (`ReaderCurationSettingsPanel`, `ReaderCurationActionBar`, `ReaderCurationFiltersAndMuteBar`, `ReaderCurationPostCard`): брати стан і фільтри з `readerStore` + `ReaderActionsContext` + `useTranslation()`.
- **`ReaderFeedView.tsx` (50 → ≤5 пропсів)** + `ReaderFeedStatusAndCacheBanners`, `ReaderFeedInlineReply`.
- **`ReaderFeedPostCard.tsx` (547 LOC, 41 → ≤8 пропсів)**:
  - Залишити в пропсах тільки локальні дані поста (`post`, `index`, `isPinned`, etc. — або `isPinned` теж читати селектором з `readerStore`).
  - Розділити великий `ReaderFeedPostCard.tsx` на компактні частини (шапка/автор, контент/прев’ю, футер дій/голосування) — ціль ≤ 350 LOC на файл.
- **`ReaderTopHeader.tsx` (41 → ≤5 пропсів)** + `ReaderTopHeaderControlsRow`.
- **`ReaderInboxDrawer.tsx` (38 → ≤3 пропси)** + `ReaderInboxReplyCard.tsx` (27 → ≤5 пропсів: лише `reply` / `item`).
- **`ReaderProfileView.tsx` (36 → ≤3 пропси)** (вже частково на `useReaderStore` + `readerProfileStore`).
- **`ReaderQuickPanel.tsx` (31 → ≤3 пропси)**.
- **`CommentItem.tsx`** — перевірити, щоб колбеки голосування/відповіді/редагування йшли з `ReaderActionsContext`, а не ланцюгом через 3 рівні.

## Файли, що зачіпаються
- Новий: `src/context/ReaderActionsContext.tsx`
- `src/store/readerStore.ts`, `src/store/readerProfileStore.ts`
- `src/components/screens/ReaderScreen.tsx`, `src/components/Reader.tsx`
- `src/components/reader/ReaderCurationView.tsx`, `ReaderFeedView.tsx`, `ReaderTopHeader.tsx`, `ReaderInboxDrawer.tsx`, `ReaderQuickPanel.tsx`, `CommentItem.tsx`
- `src/components/reader/feed/ReaderFeedPostCard.tsx` (+ нові підкомпоненти картки), `ReaderFeedInlineReply.tsx`, `ReaderFeedStatusAndCacheBanners.tsx`
- `src/components/reader/profile/ReaderProfileView.tsx`, `src/components/reader/inbox/ReaderInboxReplyCard.tsx`
- `src/hooks/reader/useReaderOrchestration.ts`, `src/hooks/useReaderBlockchainActions.ts`

## Ризики та крайні випадки
- **Бакет ререндерів у стрічці**: у `ReaderFeedPostCard` використовувати **атомарні** селектори (`useReaderStore((s) => s.pinnedPosts.includes(postKey))`), а не підписуватися на весь масив/об’єкт `revealedImages` чи `posts`, щоб розгортання одного зображення або пін одного поста не ререндерив всю стрічку.
- **Фонове кешування та `cacheManagerService`**: не ламати ключі `STORAGE_KEY_PINNED_POSTS`, `revealedImages` та експорти `loadInitialReaderConfig` / `useReaderStore` з `src/store/readerStore.ts`.
- **Делімітери профілю/інбоксу**: перевірити перехід із `NotificationToast` (`setTargetReaderPost`) та відкриття профілю автора прямо з картки поста і коментаря.

## Критерії готовності та перевірка
- Жоден екран `Reader*View`, `ReaderTopHeader`, `ReaderInboxDrawer`, `ReaderQuickPanel`, `ReaderProfileView` не має > 8 пропсів.
- `Reader.tsx` та `ReaderFeedPostCard.tsx` ≤ 400 рядків.
- Працює стрічка, курація, пошук, відкриття поста/коментарів, голос/реблог/відповідь, профіль, інбокс і налаштування читалки.
- `npm run lint` та `npm run build` проходять чисто.
