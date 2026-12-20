# Етап 4 — Синхронізація мутацій між кешами Feed, Profile та Curation

**Пріоритет**: Високий  
**Ціль**: Усунути розсинхронізацію, коли коментар, голос або редагування, виконані на дописі у **Профілі**, не відображаються на тому ж дописі у **Feed** (і навпаки), зберігаючи незалежність самих IndexedDB-сховищ (`steem_reader_feed_cache_v1` та `steem_reader_profile_cache_v1`).

## Корінь проблеми (підтверджено кодом)
- `src/hooks/reader/useReaderActions.ts:74–80`: `handleLocalVote` оновлює `posts`, `inbox`, `postComments`, `curationPosts` **і** `useReaderProfileStore.applyOptimisticVote`.
- `src/hooks/reader/useReaderActions.ts:165–190`: `handleLocalComment` оновлює **лише** `posts`, `curationPosts` та `postComments` (і матчить лише по `permlink`, без перевірки `author`), **не оновлює** `useReaderProfileStore` і **не оновлює** персистентні записи в `readerCacheDb.ts` та `profileCacheDb.ts`!

## Задачі

### 4.1. Єдина шина / координатор патчів постів (без злиття БД)
- [x] Створити компактний модуль `src/services/reader/postCachePatcher.ts` з чистими функціями:
  - ключ ідентифікації поста: `postKey = "${author}/${permlink}"` (замість одного `permlink`);
  - `patchPostAcrossCaches(options)` — синхронно патчить усі **активні** in-memory зрізи та наявні записи у двох незалежних IndexedDB-кешах (тільки якщо пост там вже є — не створює дублікати, і не патчить двічі записи, вже оновлені `readerProfileStore`):
    1. UI Feed (`setPosts` / `useReaderFeedData` + `readerCacheDb.ts` у всіх `tag_buckets`, де знайдено `author/permlink`);
    2. UI Profile (`useReaderProfileStore.patchPost` + `profileCacheDb.ts` у всіх `profile_entries`, де знайдено `author/permlink`);
    3. UI Curation (`curationPosts`) і Inbox (`inbox`);
    4. Кеш відкритих коментарів (`postComments[postKey]` із fallback на legacy `permlink`).
- [x] Підтримати відкат патчу (`rollback()`) у разі помилки блокчейн-транзакції.

### 4.2. Підключення всіх дій читача до єдиного патчера
- [x] `handleLocalComment` (`src/hooks/reader/useReaderActions.ts`):
  - Оновлювати лічильник `children` (`+1` / rollback `-1`) і в `Feed`, і в `Profile`, і в `Curation`, і в `readerCacheDb`/`profileCacheDb`, незалежно від того, з якої вкладки (`Feed` чи `Profile`) автор залишив коментар.
  - Замінити матчинг `p.permlink === parentPermlink` на `matchesPostKey(p, parentAuthor, parentPermlink)`.
  - Після `fetchComments` звіряти реальне значення `children` з мережі (`setChildrenExactUpdater`) й оновлювати обидва кеші.
  - Замінити `alert(...)` на системну локалізовану нотифікацію (`steem-app-notify` + `readerUsernameRequired` у `uk`, `en`, `es`, `ko`).
- [x] `handleLocalVote` (`useReaderActions.ts`): перевести на `patchPostAcrossCaches` із rollback при помилці транзакції, щоб голоси зберігалися в IndexedDB обох кешів після перезапуску.
- [x] Додати підтримку редагування коментаря, `pending_payout_value` (`src/types.ts`) та `applyReblogUpdater` у `postCachePatcher`.

### 4.3. Узгодженість при перемиканні вкладок і перезавантаженні
- [x] Переконатися, що при очищенні **тільки** `feedCache` дані `profileCache` лишаються цілими (і навпаки) — сховища залишаються незалежними.
- [x] Додати легку подію `steem-post-patched`, щоб відкрита вкладка Feed одразу підхопила зміни з Profile без повного рефетчу стрічки.

## Критерії приймання
- [x] Коментар до поста, доданий із вкладки **Профіль**, миттєво збільшує лічильник і показується в тому ж пості у **Feed** (і навпаки), включно після перезавантаження (`fix_test_patcn/test_stage4_cache_sync.ts`: 5/5 PASS).
- [x] Голос на пості в одному кеші узгоджений з іншим кешем.
- [x] Помилка відправки коментаря коректно відкочує зміни в обох кешах.
- [x] `npm run lint` та `npm run build` без помилок.
