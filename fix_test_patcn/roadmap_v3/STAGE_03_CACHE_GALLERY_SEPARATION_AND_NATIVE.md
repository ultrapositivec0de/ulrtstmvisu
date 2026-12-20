# Етап 3 — Роздільний кеш (окремо галерея) та нативне очищення Desktop/Tauri/Neutralino

**Пріоритет**: Високий  
**Обмеження**: Neutralino **не видаляти** — лише виправити точність підрахунку й охоплення кешу в обох рушіях (Tauri і Neutralino).

## Задачі

### 3.1. Відокремлення резервних зображень галереї від загального кешу зображень
- [ ] Розділити категорію `imageBlobs` у `src/services/cacheManagerService.ts` і `src/components/modals/settings/SettingsCacheSection.tsx` на **окремі незалежні пункти**:
  1. **Кеш зображень дописів / Reader (`post_cache`)** — безпечно очищується за замовчуванням або окремо.
  2. **Кеш стокових прев'ю (`stock`)** — окремий пункт або разом зі stock/SW.
  3. **Резервні/завантажені зображення галереї (`uploaded`)** — **строго окремий захищений пункт** (`galleryReservedImages`, за замовчуванням **OFF**), щоб жодне стандартне очищення кешу не видаляло власні зображення галереї.
  4. **Посилання галереї (`alsoRemoveGalleryLinks`)** — окремий вкладений чекбокс під `galleryReservedImages` із явним попередженням (`steem_uploaded_images_v2`, `steem_editor_source_links`).
- [ ] Передати `onlySources: ['post_cache', 'stock']` у `clearImageCache()` для звичайного очищення кешу зображень; видаляти `'uploaded'` **лише** якщо користувач явно обрав `galleryReservedImages`.
- [ ] У `src/services/imageCacheDb.ts`: при частковому очищенні (`onlySources`) чітко показувати попереджальний статус, що на WebKitGTK фізичні `.blob`-файли звільняються повністю лише після видалення всіх blob-записів або перевідкриття/компактизації БД.
- [ ] Синхронізувати нові ключі перекладу у `src/locales/{uk,en,es,ko}.ts`.

### 3.2. Повні шляхи кешу в `src-tauri/src/lib.rs` і `cacheManagerService.ts`
- [ ] У `src-tauri/src/lib.rs`:
  - Додати підтримку **Windows** (`LOCALAPPDATA`, `APPDATA`, `%LOCALAPPDATA%\<id>\EBWebView\Default\Cache` / `Code Cache` / `GPUCache`) і **macOS** (`~/Library/Caches/<id>`, `~/Library/WebKit/<id>`).
  - Додати перевірку `app_data_dir`, `app_config_dir`, `temp_dir` (крім `app_cache_dir` і `app_local_data_dir`).
  - Синхронізувати `KNOWN_APP_IDENTIFIERS` із `cacheManagerService.ts` (додати `js.neutralino.sample`, `dev-neu`, `neutralino-linux_x64`, `neutralino-linux_arm64`, `webkitgtk`).
  - Додати `webkitwebsitedata` у `is_strictly_cache_root`, `local storage` (з пробілом) у `PROTECTED_DIR_NAMES`, і дозволити обхід контейнерів `profiles`, `profile`, `service worker` (збільшити безпечну глибину обходу з `depth < 2` до `depth < 4`).
  - Забезпечити безпечне **видалення кешу без зачіпання `IndexedDB`**, поки користувач не обрав повне очищення відповідних баз; додати прозору діагностику дубльованих/осиротілих тек зображень (щоб у UI було видно реальні шляхи, які займають місце).
  - Покращити `clear_webview_browsing_data`: де можливо в Tauri v2, викликати нативне очищення кешу WebView або повертати явний перелік заблокованих файлів, які видаляться після перезапуску.
- [ ] У `src/services/cacheManagerService.ts`:
  - **Виправити потрійний підрахунок `freedBytes` у Neutralino** (рядок 507): замість `allowed.set(p, d.sizeBytes)` зберігати індивідуальний розмір кожної підпапки `p`.
  - **Виправити `clearNativeWebImageHttpCaches()`** (рядок 556): замінити `p.split('/')` на кросплатформне `p.split(/[\\/]/)`, прибрати сліпий `p.toLowerCase().includes('/.cache/')`, який чіпає ВСІ кеші в `~/.cache/`, навіть коли `nativeAndLinux: false`.
  - Не очищати нативні кеші тихо, якщо користувач зняв галочку `nativeAndLinux` (або явно попереджати й показувати точну категорію).
- [ ] Додати у моніторинг/очищення (окремо від налаштувань користувача!) тимчасові службові ключі `localStorage`: `steem_visual_html_is_stale`, `steem_editor_save_temp_visual_html`, `steem_cached_gallery_sort`, `steem_vote_logs`.

## Критерії приймання
- [ ] Очищення кешу дописів/стрічки/WebView **не видаляє** `uploaded`-зображення галереї та їхні посилання.
- [ ] Підрахунок `freedBytes` у Neutralino відповідає реальному розміру видалених підпапок.
- [ ] Rust-команда сканування бачить кросплатформні директорії та явно маркує захищені теки.
- [ ] `npm run lint`, `npm run build` та перевірка синтаксису `src-tauri/src/lib.rs` (якщо є `cargo` у середовищі).
