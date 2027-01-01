# Етап 2 — Звіт виконання: Розумний code splitting та лінивий імпорт важких модулів

Дата: 2026-12-31

## 1. Виконані зміни
1. **Винесено `APP_CHANGELOG` (35.5 KB raw / 13.6 KB gz) зі старту**
   - `src/services/updateCheckService.ts`: прибрано статичний імпорт `APP_CHANGELOG`, замінено на локальну константу `APP_VERSION = '4.8.21'` (сумісну з автоматичним оновленням у `scripts/bump-version.js`).
   - `src/components/modals/AboutModal.tsx` та `src/components/modals/settings/SettingsAboutTab.tsx`: переведено завантаження `changelog.ts` на динамічний `import()` у `useEffect` із легким станом завантаження.
   - `AppModalsHost.tsx`, `AppModals.tsx`, `SecondaryModalsSection.tsx`: прибрано зайві пропси `appChangelog` та `getChangelogText`.

2. **Лінивий імпорт `@blazeapps/dsteem` та `buffer` (`vendor-steem`: 333.8 KB raw / 99.7 KB gz)**
   - Створено `src/services/steem/dsteemLoader.ts` із кешованими `loadBuffer()`, `loadDSteem()` та `getLoadedDSteem()`.
   - `src/lib/steem.ts`, `src/services/securityService.ts`, `src/hooks/useSteemQueue.ts`, `src/hooks/useReaderBlockchainActions.ts`, `src/services/media/steemImageUploadService.ts`: прибрано статичні імпорти `dsteem` і `buffer`, криптооперації та `getClientAsync()` підвантажують модулі лише на вимогу.
   - `src/services/securityService.ts`: `bufferToBase64` / `base64ToBuffer` переведено на нативні `btoa` / `atob`.
   - `src/main.tsx` та `src/App.tsx`: прибрано статичний `import { Buffer } from 'buffer'` (залишено лише легкі `global`/`process` шими).

3. **Оптимізація `motion/react` через `LazyMotion` і `m.*`**
   - Усі 28 компонентів переведено з `motion.*` на `m.*` (`convert_motion_to_m.mjs`).
   - `src/components/screens/AppWorkspaceHost.tsx`: обгорнуто дерево в `<LazyMotion features={loadDomAnimation} strict>`.
   - `src/components/editor/TamedWidget.tsx`: `TamedWidgetSettingsMenu` (із `Reorder` / `domMax`) переведено на `React.lazy`, усередині додано власний `<LazyMotion features={loadDomMax}>`.

4. **Перероблено `codeSplitting.groups` у `vite.config.ts`**
   - Прибрано catch-all `app-services` і додано `app-shared` (`minShareCount: 2`, `includeDependenciesRecursively: false`) для компактної консолідації спільних модулів без 30+ дрібних запитів.
   - Згруповано крихітні модалки в 2 ліниві чанки (`includeDependenciesRecursively: false`):
     - `modals-editor-core` (**32.45 KB raw / 7.26 KB gz / 6.50 KB br**)
     - `modals-utility` (**19.68 KB raw / 5.01 KB gz**)
   - Додано `base64-js` та `ieee754` до `vendor-steem`, `motion-dom` і `motion-utils` до `vendor-motion`.

5. **Розділено важкі підрозділи `Reader`**
   - У `src/components/Reader.tsx` переведено на `React.lazy`: `ReaderInboxDrawer` (монтується лише при відкритому інбоксі), `ReaderCurationView`, `ReaderProfileView`, `ReaderSettingsView`.
   - Сам `Reader` зменшився з **228.33 KB raw (51.51 KB gz)** до **69.23 KB raw (17.71 KB gz)**.

6. **Оцінка локалей**
   - Після мініфікації `locale-uk` = **33.42 KB gz (28.26 KB br)**, `en` = **25.62 KB gz**, `es` = **27.43 KB gz**, `ko` = **28.73 KB gz** — завантажується лише 1 обрана мова, тож додаткове дроблення не дасть відчутної вигоди проти зайвих HTTP-запитів.

## 2. Динаміка розмірів бандлу

| Метрика | Етап 1 (база) | Етап 2 (після) | Зміна |
|---|---:|---:|---:|
| Критичний старт (всі файли `index.html`) | 1823.26 KB raw / 501.12 KB gz / 417.65 KB br | **1467.77 KB raw / 392.84 KB gz / 330.49 KB br** | **−355.49 KB raw / −108.28 KB gz / −87.16 KB br** |
| `modulepreload` JS | 1245.13 KB raw / 375.96 KB gz / 317.32 KB br | **1254.36 KB raw / 361.95 KB gz / 306.96 KB br** | **−14.01 KB gz / −10.36 KB br** |
| `vendor-steem` у старті | 333.87 KB raw / 99.05 KB gz | **0 KB (lazy)** | **−99.05 KB gz** |
| `changelog` у старті | ~36 KB raw / ~14 KB gz | **0 KB (lazy)** | **−14 KB gz** |
| `Reader` основний чанк | 228.33 KB raw / 51.51 KB gz | **69.23 KB raw / 17.71 KB gz** | **−159.10 KB raw / −33.80 KB gz** |
| `app-chrome` | 155.29 KB raw / 35.15 KB gz | **72.60 KB raw / 14.48 KB gz** | **−82.69 KB raw / −20.67 KB gz** |

Знімок: `stage2_snapshot.json`.

## 3. Верифікація
- `dist/index.html` не містить `modulepreload` для `vendor-steem`, `changelog`, `modals-editor-core`, `modals-utility`, `Reader` чи локалей.
- `npm run lint`: 0 помилок (969 warnings до існуючого коду).
- `npm run test`: 12/12 файлів, 73/73 тестів пройдено.
- `npm run build`: успішно (2.20 s).
