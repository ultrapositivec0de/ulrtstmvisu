# Звіт про виконання Етапу 4: PWA-прекеш і повний офлайн-режим редактора

## Дата та статус
- **Статус:** Завершено та верифіковано (`npm run test`, `compile_applet`, `lint_applet`, `node --check`).
- **Версія:** `4.8.21`.

## Виконані зміни
1. **Генератор `dist/precache-manifest.json` (`vite.config.ts`)**:
   - Додано плагін `createSwPrecachePlugin()` (hook `closeBundle()`), який після збірки сканує `dist/index.html` і `dist/assets/` та генерує `dist/precache-manifest.json` із секціями `version`, `generatedAt`, `core`, `fonts`, `offlineEditor`, `locales`.
   - Під час фінальної перевірки `dist/assets/` виявлено окремий чанк `VideoEmbedModal-*.js`, який не потрапив до `modals-editor-core` через шлях імпорту — його додано до `OFFLINE_EDITOR_REGEX` і `CORE_ASSET_REGEX`, тож він тепер входить і в `core`, і в `offlineEditor`.
   - Виключено з обов’язкового `core`-прекешу: `vendor-tauri`, `vendor-steem`, `vendor-exif`, `Reader*`, `HiddenWalletModal`, `KeysModal`, `KeyHashDispatcher`, `PublishModal`, `AudioPresetsModal`, `presets-*`, `SettingsAboutTab`, `changelog`, `DocReaderContainer`, `ImageOptimizerModal`, `TamedWidgetSettingsMenu` та опційні шрифти доступності (`atkinson-hyperlegible-next-*`, `lexend-*`, `opendyslexic-*`).
   - У `scripts/build-neu.js` додано `precache-manifest.json` до `pwaFilesToRemove` (сумісність з Neutralino збережено).

2. **Service Worker (`public/sw.js`) та клієнтський міст (`src/services/pwa/swBridge.ts`)**:
   - Збережено формат `const CACHE_NAME = 'steem-editor-pro-v4.8.21';` для повної сумісності з `scripts/bump-version.js` (перевірено regex-тестом: `true`).
   - Виділено окремий кеш шрифтів `FONT_CACHE_NAME = 'steem-editor-fonts-v1'`, який не очищається при оновленні версії SW.
   - На `install` завантажується `./precache-manifest.json` (`cache: 'no-store'`, fallback на базову оболонку), кожен ресурс кешується індивідуально через `Promise.allSettled`. `self.skipWaiting()` викликається лише при першій інсталяції (`!self.registration.active`).
   - На `activate` видаляються всі старі кеші, крім `CACHE_NAME` і `FONT_CACHE_NAME`, після чого викликається `self.clients.claim()`.
   - Додано обробку команд `SKIP_WAITING`, `CACHE_LOCALE`, `WARM_OFFLINE_EDITOR` (з відповіддю на `event.ports[0]` та broadcast `OFFLINE_READY`), `GET_OFFLINE_STATUS`.
   - Додано типізований сервіс `src/services/pwa/swBridge.ts` для безпечного обміну повідомленнями з SW.

3. **Стратегія прогріву Web vs PWA та локалі**:
   - У `src/components/modals/modalLoaders.ts` додано `preloadFflate`, `getPwaOfflineEditorLoaders()` і `preloadPwaOfflineEditorBundle({ force? })`.
   - У `src/hooks/useTranslation.ts` при синхронізації мови викликається `cacheActiveLocaleInSw(lang)`.
   - У `src/hooks/usePwaAndNotifications.ts` додано:
     - відстеження `waiting` SW і оновлення `swUpdateAvailable` / `swWaitingWorker` / `swOfflineReady` у `src/store/notificationsStore.ts`;
     - автоматичний виклик `CACHE_LOCALE` після реєстрації SW;
     - прогрів `warmOfflineEditorInSw` + `preloadPwaOfflineEditorBundle` у `standalone` PWA на idle (з урахуванням `shouldSkipBackgroundPreload()`) та негайний примусовий прогрів на подію `appinstalled` / `steem_pwa_app_installed`.

4. **Офлайн-надійність сховищ, черги та RC**:
   - `src/services/steem/rcService.ts`: `fetchRcAccount` повертає `null` без мережевого запиту, коли `navigator.onLine === false`.
   - `src/hooks/useQueueScheduler.ts`: планувальник пропускає тік перевірки ноди/RC при `navigator.onLine === false` без збільшення лічильника спроб.
   - `src/hooks/useSteemQueue.ts`: `executePublishQueueItem` не витрачає `retryCount` в офлайні та коректно повідомляє `modalLoadErrorOffline` (якщо не silent).
   - `src/services/cacheManagerService.ts`: очищення `stockAndSw` більше не видаляє кеші `steem-editor-pro-*` та `steem-editor-fonts-*`, зберігаючи офлайн-редактор і шрифти.

5. **UX оновлення SW та стан офлайн-готовності**:
   - У `src/components/modals/PwaFloatingBanner.tsx` додано ненав’язливий нижній банер оновлення SW (згоди користувача на `SKIP_WAITING`), оформлений через семантичні дизайн-токени.
   - У `src/components/modals/settings/SettingsKeysAndPwaTabs.tsx` (`SettingsPwaTab`) додано компактний індикатор офлайн-готовності (у `import.meta.env.PROD`) із кнопкою оновлення офлайн-кешу.
   - Додано та синхронізовано 6 ключів локалізації в `src/locales/{uk,en,es,ko}.ts`: `pwaUpdateAvailableTitle`, `pwaUpdateAvailableDesc`, `pwaUpdateNowBtn`, `pwaOfflineReady`, `pwaOfflinePreparing`, `pwaOfflineRefreshBtn`.

## Статистика `dist/precache-manifest.json`
| Група | Кількість файлів | Розмір (raw) | Розмір (gzip) |
| --- | ---: | ---: | ---: |
| `core` (оболонка + редактор + офлайн-модалки) | 28 унікальних (29 записів з `./` і `./index.html`) | 3247.07 KB | 717.46 KB |
| `fonts` (`Inter` + `JetBrains Mono`) | 12 | 198.66 KB | 198.85 KB |
| `offlineEditor` (у т.ч. `VideoEmbedModal`, `vendor-fflate`, `editorWorker`, `SettingsModal`) | 8 | 287.19 KB | 58.67 KB |
| `locales.uk` | 1 | 120.81 KB | 34.32 KB |
| `locales.en` | 1 | 78.88 KB | 26.35 KB |
| `locales.es` | 1 | 83.51 KB | 28.22 KB |
| `locales.ko` | 1 | 86.88 KB | 29.54 KB |

- **Перевірено відсутність у `core`:** `vendor-tauri` (`false`), `Reader` (`false`), `HiddenWalletModal` (`false`).
- **Перевірено наявність у `core` та `offlineEditor`:** `VideoEmbedModal` (`true` / `true`).
- **Перевірено `dist/assets/` (виключено з core/fonts/locales):** 32 чанки (у т.ч. `Reader*`, `HiddenWalletModal`, `vendor-tauri`, `vendor-steem`, `vendor-exif`, `AudioPresetsModal`, `presets-*`, `SettingsAboutTab`, `changelog`, опційні accessibility-шрифти).

## Результати верифікації
- `npm run test`: **12/12 файлів, 73/73 тести пройдено** (включно з `src/locales/locales.test.ts`).
- `compile_applet` (`tsc && vite build`): **успішно**.
- `lint_applet`: **0 помилок** (974 попередження).
- `node --check scripts/build-neu.js && node --check public/sw.js`: **успішно**.
- Сумісність `scripts/bump-version.js` з `CACHE_NAME` у `public/sw.js`: **підтверджено**.
- Наявність `sw.js`, `manifest.json`, `precache-manifest.json` у `scripts/build-neu.js`: **підтверджено**.

> Примітка щодо ручної перевірки в браузері: повноцінний прогін DevTools → Application → Cache Storage та перемикання Offline / Airplane Mode буде додатково зафіксовано в матриці тестування Етапу 6.
