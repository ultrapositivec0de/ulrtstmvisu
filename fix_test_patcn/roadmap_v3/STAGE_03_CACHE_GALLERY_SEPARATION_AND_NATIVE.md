# Етап 3 — Роздільний кеш (окремо галерея) та нативне очищення Desktop/Tauri/Neutralino

**Пріоритет**: Високий  
**Обмеження**: Neutralino **не видаляти** — лише виправити точність підрахунку й охоплення кешу в обох рушіях (Tauri і Neutralino).

## Задачі

### 3.1. Відокремлення резервних зображень галереї від загального кешу зображень
- [x] Розділити категорію `imageBlobs` у `src/services/cacheManagerService.ts` і `src/components/modals/settings/SettingsCacheSection.tsx` на **окремі незалежні пункти**:
  1. **Кеш зображень дописів / Reader (`post_cache`)** — безпечно очищується за замовчуванням або окремо.
  2. **Кеш стокових прев'ю (`stock`)** — окремий пункт або разом зі stock/SW.
  3. **Резервні/завантажені зображення галереї (`uploaded`)** — **строго окремий захищений пункт** (`galleryReservedImages`, за замовчуванням **OFF**), щоб жодне стандартне очищення кешу не видаляло власні зображення галереї.
  4. **Посилання галереї (`alsoRemoveGalleryLinks`)** — окремий вкладений чекбокс під `galleryReservedImages` із явним попередженням (`steem_uploaded_images_v2`, `steem_editor_source_links`).
- [x] Передати `onlySources: ['post_cache', 'stock']` у `clearImageCache()` для звичайного очищення кешу зображень (окремо `['post_cache']` і `['stock']`); видаляти `'uploaded'` **лише** якщо користувач явно обрав `galleryReservedImages`.
- [x] У `src/services/imageCacheDb.ts`: при частковому очищенні (`onlySources`) чітко показувати попереджальний статус, що на WebKitGTK фізичні `.blob`-файли звільняються повністю лише після видалення всіх blob-записів або перевідкриття/компактизації БД.
- [x] Синхронізувати нові ключі перекладу у `src/locales/{uk,en,es,ko}.ts`.

### 3.2. Повні шляхи кешу в `src-tauri/src/lib.rs` і `cacheManagerService.ts`
- [x] У `src-tauri/src/lib.rs`:
  - Додати підтримку **Windows** (`LOCALAPPDATA`, `APPDATA`, `%LOCALAPPDATA%\<id>\EBWebView\Default\Cache` / `Code Cache` / `GPUCache`) і **macOS** (`~/Library/Caches/<id>`, `~/Library/WebKit/<id>`).
  - Додати перевірку `app_data_dir`, `app_config_dir`, `temp_dir` (крім `app_cache_dir` і `app_local_data_dir`).
  - Синхронізувати `KNOWN_APP_IDENTIFIERS` із `cacheManagerService.ts` (додати `js.neutralino.sample`, `dev-neu`, `neutralino-linux_x64`, `neutralino-linux_arm64`, `webkitgtk`).
  - Додати `webkitwebsitedata` у `is_strictly_cache_root`, `local storage` (з пробілом) у `PROTECTED_DIR_NAMES`, і дозволити обхід контейнерів `profiles`, `profile`, `service worker` (збільшити безпечну глибину обходу з `depth < 2` до `depth < 4`).
  - Забезпечити безпечне **видалення кешу без зачіпання `IndexedDB`**, поки користувач не обрав повне очищення відповідних баз; додати прозору діагностику дубльованих/осиротілих тек зображень (`cachePathSizes`, `isDuplicateOrOrphan`).
  - Покращити `clear_webview_browsing_data`: свідомо не викликати руйнівний `clear_all_browsing_data()`, натомість чистити лише дозволені дискові кеші та повертати явний перелік заблокованих файлів (`lockedPaths`).
- [x] У `src/services/cacheManagerService.ts`:
  - **Виправити потрійний підрахунок `freedBytes` у Neutralino** (рядок 507): зберігати індивідуальний розмір кожної підпапки `p` (`cachePathSizes` + `buildNeutralinoAllowedPathSizes`).
  - **Виправити `computeSafeImageHttpCacheTargets()`**: замінити `p.split('/')` на кросплатформне `p.split(/[\\/]/)`, прибрати сліпий `p.toLowerCase().includes('/.cache/')`.
  - Не очищати нативні кеші тихо, якщо користувач зняв галочку `nativeAndLinux`.
- [x] Додати у моніторинг/очищення (окремо від налаштувань користувача!) тимчасові службові ключі `localStorage`: `steem_visual_html_is_stale`, `steem_editor_save_temp_visual_html`, `steem_cached_gallery_sort`, `steem_vote_logs`.

## Критерії приймання
- [x] Очищення кешу дописів/стрічки/WebView **не видаляє** `uploaded`-зображення галереї та їхні посилання (`fix_test_patcn/test_stage3_cache_separation.ts`: 9/9 PASS).
- [x] Підрахунок `freedBytes` у Neutralino відповідає реальному розміру видалених підпапок.
- [x] Rust-команда сканування бачить кросплатформні директорії та явно маркує захищені теки.
- [x] `npm run lint`, `npm run build` та статична перевірка синтаксису `src-tauri/src/lib.rs` пройшли (`cargo` у цьому контейнері відсутній — повна Rust-компіляція відбудеться під час Tauri CI).
