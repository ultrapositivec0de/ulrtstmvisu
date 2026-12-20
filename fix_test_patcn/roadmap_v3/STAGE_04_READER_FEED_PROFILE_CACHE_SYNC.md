# Етап 4 — Синхронізація мутацій між кешами Feed, Profile та Curation

**Пріоритет**: Високий  
**Ціль**: Усунути розсинхронізацію, коли коментар, голос або редагування, виконані на дописі у **Профілі**, не відображаються на тому ж дописі у **Feed** (і навпаки), зберігаючи незалежність самих IndexedDB-сховищ (`steem_reader_feed_cache_v1` та `steem_reader_profile_cache_v1`).

## Корінь проблеми (підтверджено кодом)
- `src/hooks/reader/useReaderActions.ts:74–80`: `handleLocalVote` оновлює `posts`, `inbox`, `postComments`, `curationPosts` **і** `useReaderProfileStore.applyOptimisticVote`.
- `src/hooks/reader/useReaderActions.ts:165–190`: `handleLocalComment` оновлює **лише** `posts`, `curationPosts` та `postComments` (і матчить лише по `permlink`, без перевірки `author`), **не оновлює** `useReaderProfileStore` і **не оновлює** персистентні записи в `readerCacheDb.ts` та `profileCacheDb.ts`!

## Задачі

### 4.1. Єдина шина / координатор патчів постів (без злиття БД)
- [ ] Створити компактний модуль `src/services/reader/postCachePatcher.ts` (або в `src/store/`) з чистими функціями:
  - ключ ідентифікації поста: `postKey = "${author}/${permlink}"` (замість одного `permlink`);
  - `patchPostAcrossCaches(key, updater)` — синхронно патчить усі **активні** in-memory зрізи та наявні записи у двох незалежних IndexedDB-кешах (тільки якщо пост там вже є — не створює дублікати!):
    1. UI Feed (`setPosts` / `useReaderFeedData` + `readerCacheDb.ts` у всіх `tag_buckets`, де знайдено `author/permlink`);
    2. UI Profile (`useReaderProfileStore` + `profileCacheDb.ts` у всіх `profile_entries`, де знайдено `author/permlink`);
    3. UI Curation (`curationPosts`) і Inbox (`inbox`);
    4. Кеш відкритих коментарів (`postComments[postKey]` або узгодження з поточним ключем).
- [ ] Підтримати відкат патчу (rollback) у разі помилки блокчейн-транзакції.

### 4.2. Підключення всіх дій читача до єдиного патчера
- [ ] `handleLocalComment` (`src/hooks/reader/useReaderActions.ts:129–213`):
  - Оновлювати лічильник `children` (`+1` / rollback `-1`) і в `Feed`, і в `Profile`, і в `Curation`, і в `readerCacheDb`/`profileCacheDb`, незалежно від того, з якої вкладки (`Feed` чи `Profile`) автор залишив коментар.
  - Замінити матчинг `p.permlink === parentPermlink` на `p.author === parentAuthor && p.permlink === parentPermlink`.
  - Після `fetchComments` (таймер 4с) звіряти реальне значення `children` з мережі й оновлювати обидва кеші (щоб прибрати розбіжності).
  - Замінити `alert(...)` на рядку 137 на системну нотифікацію/діалог (`AGENTS.md` / iframe-сумісність).
- [ ] `handleLocalVote` (`useReaderActions.ts:74–80`): перевести на `patchPostAcrossCaches`, щоб голоси зберігалися в IndexedDB обох кешів після перезапуску застосунку.
- [ ] Перевірити дії редагування коментаря/поста, `pending_payout` та `reblog`, щоб вони також проходили через `patchPostAcrossCaches`.

### 4.3. Узгодженість при перемиканні вкладок і перезавантаженні
- [ ] Переконатися, що при очищенні **тільки** `feedCache` дані `profileCache` лишаються цілими (і навпаки) — сховища залишаються незалежними.
- [ ] Додати легку подію `steem-post-patched` або підписку на `postKey`, щоб відкрита вкладка Feed одразу підхопила зміни з Profile без повного рефетчу стрічки.

## Критерії приймання
- [ ] Коментар до поста, доданий із вкладки **Профіль**, миттєво збільшує лічильник і показується в тому ж пості у **Feed** (і навпаки), включно після перезавантаження.
- [ ] Голос на пості в одному кеші узгоджений з іншим кешем.
- [ ] Помилка відправки коментаря коректно відкочує зміни в обох кешах.
- [ ] `npm run lint` та `npm run build` без помилок.
